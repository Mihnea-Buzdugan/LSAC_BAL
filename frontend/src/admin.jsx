import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import "./Admin.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

// The WebSocket must go to the same server as the HTTP API.
// (Falls back to the current origin when the API is served from the same host.)
const SOCKET_URL = API_BASE_URL || window.location.origin;

// Ticket numbers on the public page are exactly 6 letters/digits,
// so tickets created here must follow the same rule or they can never vote.
const TICKET_PATTERN = /^[A-Za-z0-9]{6}$/;

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

export default function Admin() {
  const [keyInput, setKeyInput] = useState("");
  const [adminKey, setAdminKey] = useState("");

  // votes:  { "onisoru-darius": 12, "buzdea-ana": 9, ... }
  // people: [{ id, name, film, character }, ...]  (both come from the server)
  const [votes, setVotes] = useState(null);
  const [people, setPeople] = useState([]);
  const [totalVotes, setTotalVotes] = useState(0);

  const [ticketNumber, setTicketNumber] = useState("");
  const [name, setName] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [socketStatus, setSocketStatus] = useState("Disconnected");

  // Keep the WebSocket instance between renders.
  const socketRef = useRef(null);

  // Disconnect when the component unmounts.
  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Apply a dashboard payload from either HTTP or WebSocket.
  function applyDashboard(data) {
    if (!data || !data.votes) return;

    setVotes(data.votes);
    setTotalVotes(data.totalVotes ?? 0);

    if (Array.isArray(data.people)) {
      setPeople(data.people);
    }
  }

  // Load initial voting results using HTTP.
  async function loadDashboard(key) {
    const data = await requestJson(
      `${API_BASE_URL}/api/admin/dashboard`,
      {
        headers: {
          "x-admin-key": key,
        },
      }
    );

    applyDashboard(data);
  }

  // Establish authenticated WebSocket connection.
  function connectToVoteUpdates(key) {
    // Disconnect any previous connection.
    socketRef.current?.disconnect();

    setSocketStatus("Connecting...");

    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
      auth: {
        adminKey: key,
      },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    // Successfully connected.
    socket.on("connect", () => {
      setSocketStatus("Live");
    });

    // Receive updated voting results.
    socket.on("votes:update", applyDashboard);

    // Connection lost.
    socket.on("disconnect", () => {
      setSocketStatus("Reconnecting...");
    });

    // Connection error.
    socket.on("connect_error", (err) => {
      setSocketStatus("Connection failed");
      console.error("WebSocket connection error:", err.message);
    });

    socketRef.current = socket;
  }

  // Admin authentication.
  async function handleLogin(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    const key = keyInput.trim();

    try {
      // Verify admin key through the HTTP API.
      await loadDashboard(key);

      setAdminKey(key);

      // Connect to WebSocket after successful authentication.
      connectToVoteUpdates(key);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Manual refresh if needed.
  async function handleRefresh() {
    setError("");
    setLoading(true);

    try {
      await loadDashboard(adminKey);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Create a new ticket.
  async function handleCreateTicket(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const trimmedTicket = ticketNumber.trim();

    if (!TICKET_PATTERN.test(trimmedTicket)) {
      setError("The ticket number must be exactly 6 characters (letters and digits only).");
      return;
    }

    setSaving(true);

    try {
      const data = await requestJson(
        `${API_BASE_URL}/api/admin/tickets`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-key": adminKey,
          },
          body: JSON.stringify({
            ticketNumber: trimmedTicket,
            name: name.trim(),
          }),
        }
      );

      setMessage(data.message);

      setTicketNumber("");
      setName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Admin logout.
  function handleLogout() {
    socketRef.current?.disconnect();
    socketRef.current = null;

    setSocketStatus("Disconnected");

    setAdminKey("");
    setKeyInput("");

    setVotes(null);
    setPeople([]);
    setTotalVotes(0);

    setError("");
    setMessage("");
  }

  // Admin login screen.
  if (!adminKey) {
    return (
      <main className="admin-container">
        <section className="admin-login">
          <h1>Admin Panel</h1>
          <p>Enter your admin key to continue.</p>

          {error && (
            <div className="admin-error">{error}</div>
          )}

          <form onSubmit={handleLogin}>
            <label htmlFor="admin-key">
              Admin key
            </label>

            <input
              id="admin-key"
              type="password"
              value={keyInput}
              onChange={(event) =>
                setKeyInput(event.target.value)
              }
              placeholder="Enter admin key"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Connecting..." : "Login"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  // Share of all votes received by one participant.
  const percentage = (count) =>
    totalVotes > 0 ? (count / totalVotes) * 100 : 0;

  return (
    <main className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Manage tickets and view voting results.</p>
        </div>

        <button
          type="button"
          className="admin-secondary-button"
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      {error && (
        <div className="admin-error">{error}</div>
      )}

      {message && (
        <div className="admin-success">{message}</div>
      )}

      {/* Voting statistics */}
      <section className="admin-section">
        <div className="admin-section-header">
          <div>
            <h2>Voting Results</h2>

            <p className="socket-status">
              WebSocket:{" "}
              <span
                className={
                  socketStatus === "Live"
                    ? "socket-live"
                    : "socket-offline"
                }
              >
                {socketStatus}
              </span>
            </p>
          </div>

          <button
            type="button"
            className="admin-secondary-button"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="admin-total-votes">
          <span>Total votes</span>
          <strong>{totalVotes}</strong>
        </div>

        <div className="vote-grid">
          {people.map((person) => {
            const count = votes?.[person.id] ?? 0;
            const percent = percentage(count);

            return (
              <article
                className="vote-card"
                key={person.id}
              >
                <div className="vote-card-header">
                  <h3>{person.name}</h3>
                  <strong>
                    {count} {count === 1 ? "vote" : "votes"}
                  </strong>
                </div>

                <p className="vote-card-meta">
                  {person.film} &middot; as {person.character}
                </p>

                <div className="vote-progress">
                  <div
                    className="vote-progress-fill"
                    style={{
                      width: `${percent}%`,
                    }}
                  />
                </div>

                <span className="vote-percentage">
                  {percent.toFixed(1)}%
                </span>
              </article>
            );
          })}
        </div>
      </section>

      {/* Ticket creation */}
      <section className="admin-section">
        <h2>Create a Ticket</h2>

        <form
          className="ticket-form"
          onSubmit={handleCreateTicket}
        >
          <div className="admin-form-field">
            <label htmlFor="ticket-number">
              Ticket number (6 letters/digits)
            </label>

            <input
              id="ticket-number"
              type="text"
              value={ticketNumber}
              onChange={(event) =>
                setTicketNumber(event.target.value)
              }
              placeholder="e.g. MX4T9H"
              maxLength={6}
              pattern="[A-Za-z0-9]{6}"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </div>

          <div className="admin-form-field">
            <label htmlFor="ticket-name">
              Name (optional)
            </label>

            <input
              id="ticket-name"
              type="text"
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="e.g. John Doe"
              maxLength={100}
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving ? "Creating..." : "Create Ticket"}
          </button>
        </form>
      </section>
    </main>
  );
}