/**
 * FuelGuard AI - Coach & Healthcare Professional Routes
 * Consent-governed athlete rosters, longitudinal summaries, and attributed clinical/coaching notes.
 */
const express = require("express");
const Storage = require("../models/storage");
const { authenticateToken, requireRole, requireOwnershipOrConsent } = require("../middleware/auth");
const { calculatePersonalBaseline } = require("../services/baselineService");

const router = express.Router();

// GET /api/professional/roster - Get list of consented athletes for the logged-in coach or healthcare professional
router.get("/roster", authenticateToken, requireRole(["coach", "healthcare", "admin"]), async (req, res, next) => {
  try {
    const relationships = await Storage.getRelationshipsForProfessional(req.user.id);
    const athleteIds = relationships.map((r) => r.athleteId);

    const athletesWithSummary = [];
    for (const athleteId of athleteIds) {
      const athlete = await Storage.findUserById(athleteId);
      if (athlete) {
        const latestCheckInList = await Storage.getCheckInsByUser(athleteId, { limit: 1 });
        const latestRisk = await Storage.getLatestRiskAssessment(athleteId);
        const rel = relationships.find((r) => r.athleteId === athleteId);

        athletesWithSummary.push({
          id: athlete.id,
          name: athlete.name,
          sport: athlete.sport,
          primaryGoal: athlete.primaryGoal,
          consentGrantedAt: rel.createdAt,
          consentScopes: rel.scopes || ["training_load", "recovery_trends"],
          latestCheckIn: latestCheckInList[0] || null,
          latestRisk: latestRisk
            ? {
                score: latestRisk.score,
                band: latestRisk.band,
                bandName: latestRisk.bandName,
                timestamp: latestRisk.timestamp,
              }
            : null,
        });
      }
    }

    res.json({
      success: true,
      count: athletesWithSummary.length,
      athletes: athletesWithSummary,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/professional/athletes/:athleteId/summary - Consented athlete longitudinal health overview
router.get(
  "/athletes/:athleteId/summary",
  authenticateToken,
  requireRole(["coach", "healthcare", "admin"]),
  requireOwnershipOrConsent((req) => req.params.athleteId),
  async (req, res, next) => {
    try {
      const { athleteId } = req.params;
      const athlete = await Storage.findUserById(athleteId);
      if (!athlete) {
        return res.status(404).json({ success: false, error: "Athlete not found." });
      }

      const checkIns = await Storage.getCheckInsByUser(athleteId, { limit: 14 });
      const riskAssessments = await Storage.getRiskAssessmentsByUser(athleteId, 14);
      const baseline = await calculatePersonalBaseline(athleteId, 7);
      const notes = await Storage.getProfessionalNotes(athleteId);

      await Storage.recordAuditLog({
        userId: req.user.id,
        action: "PROFESSIONAL_RECORD_REVIEW",
        resourceType: "ATHLETE_HEALTH_SUMMARY",
        resourceId: athleteId,
        details: { reviewerRole: req.user.role },
        ip: req.ip,
      });

      const { passwordHash: _, ...safeAthlete } = athlete;

      res.json({
        success: true,
        athlete: safeAthlete,
        baseline,
        checkIns,
        riskAssessments,
        notes,
        reviewer: {
          id: req.user.id,
          name: req.user.name,
          role: req.user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/professional/athletes/:athleteId/notes - Add professional clinical or training note
router.post(
  "/athletes/:athleteId/notes",
  authenticateToken,
  requireRole(["coach", "healthcare", "admin"]),
  requireOwnershipOrConsent((req) => req.params.athleteId),
  async (req, res, next) => {
    try {
      const { athleteId } = req.params;
      const { text, noteType = "observation" } = req.body;

      if (!text || !text.trim()) {
        return res.status(400).json({ success: false, error: "Note text is required." });
      }

      const note = await Storage.createProfessionalNote({
        athleteId,
        authorId: req.user.id,
        authorName: req.user.name,
        authorRole: req.user.role,
        noteType,
        text: text.trim(),
        acknowledgedByAthlete: false,
      });

      // Send in-app notification to the athlete
      await Storage.createNotification({
        userId: athleteId,
        type: "insight",
        severity: "info",
        title: `New Note from ${req.user.name} (${req.user.role === "coach" ? "Coach" : "Healthcare Practitioner"})`,
        message: text.slice(0, 120),
        link: "/dashboard",
      });

      await Storage.recordAuditLog({
        userId: req.user.id,
        action: "PROFESSIONAL_NOTE_CREATED",
        resourceType: "NOTE",
        resourceId: note.id,
        details: { athleteId, noteType },
        ip: req.ip,
      });

      res.status(201).json({ success: true, note });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/professional/consent-grant - Athlete explicitly grants consent to a coach or healthcare practitioner
router.post("/consent-grant", authenticateToken, requireRole(["athlete"]), async (req, res, next) => {
  try {
    const { professionalEmail, professionalId, scopes = ["training_load", "recovery_trends"] } = req.body;

    let targetProfessional = null;
    if (professionalId) {
      targetProfessional = await Storage.findUserById(professionalId);
    } else if (professionalEmail) {
      targetProfessional = await Storage.findUserByEmail(professionalEmail);
    }

    if (!targetProfessional || (targetProfessional.role !== "coach" && targetProfessional.role !== "healthcare")) {
      return res.status(404).json({
        success: false,
        error: "Qualified coach or healthcare professional account not found with provided identifier.",
      });
    }

    const rel = await Storage.createRelationship({
      athleteId: req.user.id,
      professionalId: targetProfessional.id,
      professionalRole: targetProfessional.role,
      scopes,
      status: "active",
    });

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: "CONSENT_RELATIONSHIP_GRANTED",
      resourceType: "RELATIONSHIP",
      resourceId: rel.id,
      details: { professionalId: targetProfessional.id, scopes },
      ip: req.ip,
    });

    res.json({
      success: true,
      message: `Explicit access granted to ${targetProfessional.name} (${targetProfessional.role}).`,
      relationship: rel,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/professional/consent-revoke - Revoke consent immediately
router.post("/consent-revoke", authenticateToken, requireRole(["athlete"]), async (req, res, next) => {
  try {
    const { relationshipId } = req.body;
    if (!relationshipId) {
      return res.status(400).json({ success: false, error: "Relationship ID required." });
    }

    const updated = await Storage.updateRelationship(relationshipId, {
      status: "revoked",
      revokedAt: new Date().toISOString(),
    });

    await Storage.recordAuditLog({
      userId: req.user.id,
      action: "CONSENT_RELATIONSHIP_REVOKED",
      resourceType: "RELATIONSHIP",
      resourceId: relationshipId,
      ip: req.ip,
    });

    res.json({ success: true, message: "Consent revoked. Access has been removed immediately." });
  } catch (err) {
    next(err);
  }
});

// POST /api/professional/broadcast - Dispatch a team-wide coaching or nutrition guidance announcement
router.post(
  "/broadcast",
  authenticateToken,
  requireRole(["coach", "healthcare", "admin"]),
  async (req, res, next) => {
    try {
      const { message, noteType = "training_adjustment" } = req.body;
      if (!message || !message.trim()) {
        return res.status(400).json({ success: false, error: "Broadcast message is required." });
      }

      const relationships = await Storage.getRelationshipsForProfessional(req.user.id);
      const activeRoster = relationships.filter((r) => r.status === "active");

      if (activeRoster.length === 0) {
        return res.status(400).json({
          success: false,
          error: "No active consented athletes found in your roster to broadcast to.",
        });
      }

      let count = 0;
      for (const rel of activeRoster) {
        await Storage.createProfessionalNote({
          athleteId: rel.athleteId,
          authorId: req.user.id,
          authorName: req.user.name,
          authorRole: req.user.role,
          noteType,
          text: `[SQUAD BROADCAST] ${message.trim()}`,
          acknowledgedByAthlete: false,
        });

        await Storage.createNotification({
          userId: rel.athleteId,
          type: "insight",
          severity: "info",
          title: `Squad Announcement from ${req.user.name} (${req.user.role === "coach" ? "Coach" : "Clinician"})`,
          message: message.trim().slice(0, 120),
          link: "/dashboard",
        });

        count++;
      }

      await Storage.recordAuditLog({
        userId: req.user.id,
        action: "PROFESSIONAL_SQUAD_BROADCAST",
        resourceType: "NOTE",
        details: { count, noteType },
        ip: req.ip,
      });

      res.json({
        success: true,
        message: `Successfully broadcast guidance to ${count} consented athlete(s).`,
        recipientsCount: count,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
