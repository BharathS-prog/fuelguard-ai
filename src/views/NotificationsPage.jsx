import React, { useState, useEffect } from "react";
import { Bell, Check, ShieldAlert, AlertTriangle, Info, CheckCheck } from "lucide-react";
import { api } from "../api/client";

export function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      if (res.success && res.notifications) {
        setNotifications(res.notifications);
      }
    } catch (err) {
      console.warn("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.warn("Failed to mark read:", err);
    }
  };

  return (
    <div className="notifications-view-root">
      <div className="view-header-row">
        <div>
          <h2>Notifications & Alert Center</h2>
          <p className="subtext">
            In-app recovery alerts, professional note notifications, and system advisories.
          </p>
        </div>
        <div className="unread-count-pill">
          <span>{notifications.filter((n) => !n.read).length} Unread</span>
        </div>
      </div>

      <div className="dash-card notifications-list-card">
        {notifications.length > 0 ? (
          <div className="notifications-timeline">
            {notifications.map((item) => {
              const isEmergency = item.severity === "critical" || item.type === "emergency";
              const isWarning = item.severity === "warning";
              return (
                <div
                  key={item.id}
                  className={`notification-item-row ${item.read ? "read" : "unread"} ${isEmergency ? "emergency-item" : ""}`}
                >
                  <div className="notif-icon-col">
                    {isEmergency ? (
                      <ShieldAlert size={20} className="icon-red pulse" />
                    ) : isWarning ? (
                      <AlertTriangle size={20} className="icon-gold" />
                    ) : (
                      <Info size={20} className="icon-blue" />
                    )}
                  </div>

                  <div className="notif-content-col">
                    <div className="notif-title-row">
                      <h4>{item.title}</h4>
                      <small className="notif-time">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </small>
                    </div>
                    <p className="notif-body-text">{item.message}</p>
                    <div className="notif-tags-row">
                      <span className={`severity-tag ${item.severity || "info"}`}>
                        {item.severity?.toUpperCase() || "INFO"}
                      </span>
                      <span className="type-tag">{item.type}</span>
                    </div>
                  </div>

                  <div className="notif-action-col">
                    {!item.read && (
                      <button
                        className="mark-read-btn"
                        onClick={() => handleMarkRead(item.id)}
                        title="Mark as read"
                      >
                        <Check size={16} /> Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-notifications-box text-center">
            <CheckCheck size={36} className="icon-green" />
            <p>You have acknowledged all recovery and training notifications.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsPage;
