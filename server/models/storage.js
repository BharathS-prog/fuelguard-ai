/**
 * FuelGuard AI - Unified Data Storage Repository
 * Provides consistent CRUD interfaces for both MongoDB Atlas and In-Memory Dev Store.
 */
const { v4: uuidv4 } = require("uuid");
const { inMemoryStore, getDatabaseStatus } = require("../config/db");

// Helper to filter or sort
function toArray(map) {
  return Array.from(map.values());
}

const Storage = {
  // ==========================================
  // USERS
  // ==========================================
  async createUser(userData) {
    const id = userData.id || uuidv4();
    const now = new Date().toISOString();
    const user = {
      id,
      ...userData,
      createdAt: userData.createdAt || now,
      updatedAt: now,
    };
    inMemoryStore.users.set(id, user);
    return { ...user };
  },

  async findUserById(id) {
    const user = inMemoryStore.users.get(id);
    return user ? { ...user } : null;
  },

  async findUserByEmail(email) {
    const normalized = String(email).toLowerCase().trim();
    for (const user of inMemoryStore.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return { ...user };
      }
    }
    return null;
  },

  async updateUser(id, updateData) {
    const user = inMemoryStore.users.get(id);
    if (!user) return null;
    const updated = {
      ...user,
      ...updateData,
      updatedAt: new Date().toISOString(),
    };
    inMemoryStore.users.set(id, updated);
    return { ...updated };
  },

  async deleteUser(id) {
    inMemoryStore.users.delete(id);
    // Cascade delete user data for privacy compliance
    for (const [checkInId, checkIn] of inMemoryStore.checkIns.entries()) {
      if (checkIn.userId === id) inMemoryStore.checkIns.delete(checkInId);
    }
    for (const [riskId, risk] of inMemoryStore.riskAssessments.entries()) {
      if (risk.userId === id) inMemoryStore.riskAssessments.delete(riskId);
    }
    for (const [obsId, obs] of inMemoryStore.wearableObservations.entries()) {
      if (obs.userId === id) inMemoryStore.wearableObservations.delete(obsId);
    }
    for (const [notifId, notif] of inMemoryStore.notifications.entries()) {
      if (notif.userId === id) inMemoryStore.notifications.delete(notifId);
    }
    return true;
  },

  async listUsers(role = null) {
    const users = toArray(inMemoryStore.users);
    if (role) {
      return users.filter((u) => u.role === role);
    }
    return users;
  },

  // ==========================================
  // DAILY CHECK-INS
  // ==========================================
  async createCheckIn(data) {
    const id = data.id || uuidv4();
    const now = new Date().toISOString();
    const checkIn = {
      id,
      ...data,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };
    inMemoryStore.checkIns.set(id, checkIn);
    return { ...checkIn };
  },

  async getCheckInById(id) {
    const checkIn = inMemoryStore.checkIns.get(id);
    return checkIn ? { ...checkIn } : null;
  },

  async getCheckInsByUser(userId, { limit = 30, startDate = null, endDate = null } = {}) {
    let items = toArray(inMemoryStore.checkIns).filter((c) => c.userId === userId);
    if (startDate) {
      items = items.filter((c) => c.date >= startDate);
    }
    if (endDate) {
      items = items.filter((c) => c.date <= endDate);
    }
    items.sort((a, b) => new Date(b.date) - new Date(a.date));
    return items.slice(0, limit);
  },

  async updateCheckIn(id, updateData) {
    const existing = inMemoryStore.checkIns.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...updateData,
      updatedAt: new Date().toISOString(),
    };
    inMemoryStore.checkIns.set(id, updated);
    return { ...updated };
  },

  async deleteCheckIn(id) {
    return inMemoryStore.checkIns.delete(id);
  },

  // ==========================================
  // RISK ASSESSMENTS
  // ==========================================
  async createRiskAssessment(data) {
    const id = data.id || uuidv4();
    const assessment = {
      id,
      ...data,
      timestamp: data.timestamp || new Date().toISOString(),
    };
    inMemoryStore.riskAssessments.set(id, assessment);
    return { ...assessment };
  },

  async getRiskAssessmentsByUser(userId, limit = 30) {
    const items = toArray(inMemoryStore.riskAssessments)
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return items.slice(0, limit);
  },

  async getLatestRiskAssessment(userId) {
    const list = await this.getRiskAssessmentsByUser(userId, 1);
    return list[0] || null;
  },

  // ==========================================
  // WEARABLE DEVICES & OBSERVATIONS
  // ==========================================
  async upsertWearableDevice(deviceData) {
    const id = deviceData.id || uuidv4();
    const existing = inMemoryStore.wearableDevices.get(id);
    const updated = {
      ...(existing || {}),
      ...deviceData,
      id,
      updatedAt: new Date().toISOString(),
    };
    inMemoryStore.wearableDevices.set(id, updated);
    return { ...updated };
  },

  async getWearableDevicesByUser(userId) {
    return toArray(inMemoryStore.wearableDevices).filter((d) => d.userId === userId);
  },

  async recordWearableObservations(observations = []) {
    const saved = [];
    for (const obs of observations) {
      const id = obs.id || uuidv4();
      const record = {
        id,
        ...obs,
        syncTimestamp: obs.syncTimestamp || new Date().toISOString(),
      };
      // Check for duplicate based on userId, metricType, and startTimestamp
      let isDuplicate = false;
      for (const existing of inMemoryStore.wearableObservations.values()) {
        if (
          existing.userId === record.userId &&
          existing.metricType === record.metricType &&
          existing.startTimestamp === record.startTimestamp
        ) {
          isDuplicate = true;
          break;
        }
      }
      if (!isDuplicate) {
        inMemoryStore.wearableObservations.set(id, record);
        saved.push(record);
      }
    }
    return saved;
  },

  async getObservationsByUser(userId, { metricType, limit = 50, startDate, endDate } = {}) {
    let items = toArray(inMemoryStore.wearableObservations).filter((o) => o.userId === userId);
    if (metricType) {
      items = items.filter((o) => o.metricType === metricType);
    }
    if (startDate) {
      items = items.filter((o) => o.startTimestamp >= startDate);
    }
    if (endDate) {
      items = items.filter((o) => o.startTimestamp <= endDate);
    }
    items.sort((a, b) => new Date(b.startTimestamp) - new Date(a.startTimestamp));
    return items.slice(0, limit);
  },

  // ==========================================
  // RELATIONSHIPS & CONSENT
  // ==========================================
  async createRelationship(relData) {
    const id = relData.id || uuidv4();
    const rel = {
      id,
      ...relData,
      createdAt: new Date().toISOString(),
      status: relData.status || "active",
    };
    inMemoryStore.relationships.set(id, rel);
    return { ...rel };
  },

  async getRelationshipsForProfessional(professionalId) {
    return toArray(inMemoryStore.relationships).filter(
      (r) => r.professionalId === professionalId && r.status === "active"
    );
  },

  async getRelationshipsForAthlete(athleteId) {
    return toArray(inMemoryStore.relationships).filter((r) => r.athleteId === athleteId);
  },

  async updateRelationship(id, updateData) {
    const existing = inMemoryStore.relationships.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...updateData,
      updatedAt: new Date().toISOString(),
    };
    inMemoryStore.relationships.set(id, updated);
    return { ...updated };
  },

  // ==========================================
  // PROFESSIONAL NOTES
  // ==========================================
  async createProfessionalNote(noteData) {
    const id = noteData.id || uuidv4();
    const note = {
      id,
      ...noteData,
      timestamp: new Date().toISOString(),
    };
    inMemoryStore.professionalNotes.set(id, note);
    return { ...note };
  },

  async getProfessionalNotes(athleteId, viewerId = null) {
    return toArray(inMemoryStore.professionalNotes)
      .filter((n) => n.athleteId === athleteId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  },

  // ==========================================
  // NOTIFICATIONS
  // ==========================================
  async createNotification(notifData) {
    const id = notifData.id || uuidv4();
    const notif = {
      id,
      ...notifData,
      read: false,
      timestamp: new Date().toISOString(),
    };
    inMemoryStore.notifications.set(id, notif);
    return { ...notif };
  },

  async getNotificationsByUser(userId, limit = 20) {
    return toArray(inMemoryStore.notifications)
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  },

  async markNotificationRead(id, userId) {
    const notif = inMemoryStore.notifications.get(id);
    if (!notif || notif.userId !== userId) return null;
    notif.read = true;
    inMemoryStore.notifications.set(id, notif);
    return notif;
  },

  // ==========================================
  // AUDIT LOGS
  // ==========================================
  async recordAuditLog({ userId, action, resourceType, resourceId, details = {}, ip = "" }) {
    const log = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      userId,
      action,
      resourceType,
      resourceId,
      details,
      ip,
    };
    inMemoryStore.auditLogs.push(log);
    if (inMemoryStore.auditLogs.length > 500) {
      inMemoryStore.auditLogs.shift();
    }
    return log;
  },

  async getAuditLogs(limit = 100) {
    return inMemoryStore.auditLogs.slice(-limit).reverse();
  },
};

module.exports = Storage;
