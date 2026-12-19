import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  ArrowUpRight,
  Trash2,
  PenTool,
  Moon,
  Sun,
  LogOut,
  Link as LinkIcon,
  Search,
  LayoutGrid,
  List,
  Box,
  X,
} from "lucide-react";
import { useStudioTheme, getInitials } from "./lib/theme";

export default function Dashboard() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useStudioTheme();
  const username = localStorage.getItem("collab_username");

  const [recentBoards, setRecentBoards] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");

  useEffect(() => {
    if (!username) {
      navigate("/");
      return;
    }

    const saved = localStorage.getItem("recent_boards");
    if (saved) {
      try {
        setRecentBoards(
          JSON.parse(saved).sort((a, b) => b.updatedAt - a.updatedAt)
        );
      } catch {
        // Ignore malformed local storage
      }
    }
  }, [username, navigate]);

  const logout = () => {
    localStorage.removeItem("collab_token");
    localStorage.removeItem("collab_username");
    navigate("/");
  };

  const createBoard = () => {
    setNewBoardName("");
    setCreateModalOpen(true);
  };

  const handleCreateBoard = (e) => {
    e.preventDefault();
    const roomId = crypto.randomUUID();
    const trimmedName = newBoardName.trim() || "Untitled Diagram";
    const newBoard = {
      id: roomId,
      name: trimmedName,
      updatedAt: Date.now(),
    };
    const updated = [newBoard, ...recentBoards.filter((b) => b.id !== roomId)];
    localStorage.setItem("recent_boards", JSON.stringify(updated));
    setCreateModalOpen(false);
    setNewBoardName("");
    navigate(`/whiteboard?room=${roomId}`);
  };

  const openBoard = (roomId) => {
    const updated = recentBoards
      .map((b) => (b.id === roomId ? { ...b, updatedAt: Date.now() } : b))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    localStorage.setItem("recent_boards", JSON.stringify(updated));
    navigate(`/whiteboard?room=${roomId}`);
  };

  const deleteBoard = (e, roomId) => {
    e.stopPropagation();
    const updated = recentBoards.filter((b) => b.id !== roomId);
    setRecentBoards(updated);
    localStorage.setItem("recent_boards", JSON.stringify(updated));
    localStorage.removeItem(`collab_board_history_${roomId}`);
  };

  const handleJoinByLink = (e) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;

    let roomId = raw;
    try {
      const parsed = new URL(raw);
      const paramRoom = parsed.searchParams.get("room");
      if (paramRoom) roomId = paramRoom;
    } catch {
      // Treat as raw room ID
    }

    const existing = recentBoards.find((b) => b.id === roomId);
    const updated = existing
      ? recentBoards
          .map((b) => (b.id === roomId ? { ...b, updatedAt: Date.now() } : b))
          .sort((a, b) => b.updatedAt - a.updatedAt)
      : [{ id: roomId, name: "Shared Board", updatedAt: Date.now() }, ...recentBoards];

    localStorage.setItem("recent_boards", JSON.stringify(updated));
    setJoinModalOpen(false);
    setJoinInput("");
    navigate(`/whiteboard?room=${encodeURIComponent(roomId)}`);
  };

  const filteredBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentBoards;
    return recentBoards.filter(
      (b) =>
        (b.name || "").toLowerCase().includes(q) ||
        (b.id || "").toLowerCase().includes(q)
    );
  }, [recentBoards, searchQuery]);

  const userInitials = getInitials(username);

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Sticky Frosted Navbar */}
      <header className="sticky top-0 z-30 h-16 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-6xl h-full mx-auto px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-light-primary dark:bg-dark-primary flex items-center justify-center text-light-on-primary dark:text-dark-on-primary shadow-sm">
              <PenTool size={16} aria-hidden="true" />
            </div>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              CollabSpace
            </span>
            <div
              className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant"
              aria-hidden="true"
            />
            <div className="flex items-center gap-2">
              <div
                role="img"
                aria-label={username || "User"}
                className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
              >
                <span className="font-label text-label-sm">{userInitials}</span>
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-success ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-low"
                  aria-hidden="true"
                />
              </div>
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {username}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle studio theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              <LogOut size={16} aria-hidden="true" />
              <span className="font-label text-label-md">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface">
              Welcome back,{" "}
              <span className="text-light-primary dark:text-dark-primary">
                {username}
              </span>
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Create, search, or resume your collaborative whiteboards and UML diagrams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setJoinModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change shadow-sm"
            >
              <LinkIcon
                size={16}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                aria-hidden="true"
              />
              <span className="font-label text-label-lg">Join by Link</span>
            </button>

            <button
              type="button"
              onClick={createBoard}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change shadow-sm"
            >
              <Plus size={18} aria-hidden="true" />
              <span className="font-label text-label-lg">New Board</span>
            </button>
          </div>
        </section>

        {/* Search & View Toggle Bar */}
        {recentBoards.length > 0 && (
          <section
            aria-label="Filter boards"
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm"
          >
            <div className="relative flex-1 max-w-md flex items-center">
              <Search
                size={16}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search boards by title or room ID..."
                aria-label="Search boards"
                className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-md focus:bg-light-surface-container-lowest dark:focus:bg-dark-surface-container-high focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
              />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {filteredBoards.length}{" "}
                {filteredBoards.length === 1 ? "board" : "boards"}
              </span>
              <div
                className="h-5 w-px bg-light-outline-variant dark:bg-dark-outline-variant"
                aria-hidden="true"
              />
              <div
                role="group"
                aria-label="View layout"
                className="flex items-center gap-1 bg-light-surface-container-low dark:bg-dark-surface-container p-1 rounded"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-sm transition-colors ${
                    viewMode === "grid"
                      ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-sm transition-colors ${
                    viewMode === "list"
                      ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  <List size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Empty State */}
        {recentBoards.length === 0 ? (
          <div className="border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-16 sm:p-20 flex flex-col items-center justify-center text-center bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-sm">
            <div className="w-16 h-16 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-full flex items-center justify-center mb-6">
              <Box
                size={28}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
            </div>
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mb-2">
              No boards yet
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md mx-auto mb-8">
              Get started by creating a new collaborative whiteboard and sharing the link with your team.
            </p>
            <button
              type="button"
              onClick={createBoard}
              className="inline-flex items-center gap-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container font-label text-label-lg px-5 py-2.5 rounded transition-colors duration-state-change shadow-sm"
            >
              <Plus size={18} aria-hidden="true" />
              <span>Create Board</span>
            </button>
          </div>
        ) : filteredBoards.length === 0 ? (
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-12 text-center">
            <p className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface mb-1">
              No matching boards
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Try a different board title or room ID.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View */
          <section
            aria-label="Boards grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch"
          >
            {filteredBoards.map((board) => (
              <article
                key={board.id}
                onClick={() => openBoard(board.id)}
                className="group cursor-pointer rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary hover:shadow-md transition-all duration-state-change flex flex-col overflow-hidden"
              >
                {/* Architectural Thumbnail Preview */}
                <div className="h-32 thumb-dot-grid bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 border-b border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-center gap-3">
                  <div className="w-24 h-14 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary p-1.5 flex flex-col justify-between shadow-sm">
                    <div className="h-2 w-12 rounded-sm bg-light-primary/30 dark:bg-dark-primary/30" />
                    <div className="h-1.5 w-16 rounded-sm bg-light-outline-variant dark:bg-dark-outline-variant" />
                    <div className="h-1.5 w-10 rounded-sm bg-light-outline-variant dark:bg-dark-outline-variant" />
                  </div>
                  <div className="w-6 h-0.5 bg-light-outline-variant dark:bg-dark-outline-variant" />
                  <div className="w-24 h-14 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-secondary dark:border-dark-secondary p-1.5 flex flex-col justify-between shadow-sm">
                    <div className="h-2 w-14 rounded-sm bg-light-secondary/30 dark:bg-dark-secondary/30" />
                    <div className="h-1.5 w-16 rounded-sm bg-light-outline-variant dark:bg-dark-outline-variant" />
                    <div className="h-1.5 w-12 rounded-sm bg-light-outline-variant dark:bg-dark-outline-variant" />
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1 min-w-0">
                      <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface truncate group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                        {board.name}
                      </h2>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        Edited {new Date(board.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <span className="p-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary group-hover:bg-light-primary group-hover:text-light-on-primary dark:group-hover:bg-dark-primary dark:group-hover:text-dark-on-primary transition-colors shrink-0">
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </span>
                  </div>

                  <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {board.id}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => deleteBoard(e, board.id)}
                      aria-label={`Delete ${board.name}`}
                      title="Delete Board"
                      className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/40 transition-colors shrink-0"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          /* List View */
          <section
            aria-label="Boards list"
            className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden shadow-sm"
          >
            <div className="px-5 py-3 bg-light-surface-container-low dark:bg-dark-surface-container grid grid-cols-12 gap-4 items-center font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="col-span-5">Board Name</span>
              <span className="col-span-3">Room ID</span>
              <span className="col-span-2">Last Edited</span>
              <span className="col-span-2 text-right">Actions</span>
            </div>

            {filteredBoards.map((board) => (
              <div
                key={board.id}
                onClick={() => openBoard(board.id)}
                className="px-5 py-3.5 grid grid-cols-12 gap-4 items-center hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/60 cursor-pointer transition-colors"
              >
                <div className="col-span-5 flex items-center gap-3 min-w-0">
                  <PenTool
                    size={16}
                    className="text-light-primary dark:text-dark-primary shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {board.name}
                  </span>
                </div>
                <span className="col-span-3 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {board.id}
                </span>
                <span className="col-span-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {new Date(board.updatedAt).toLocaleDateString()}
                </span>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openBoard(board.id);
                    }}
                    className="px-2.5 py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={(e) => deleteBoard(e, board.id)}
                    aria-label={`Delete ${board.name}`}
                    className="p-1 rounded text-light-on-surface-variant hover:text-light-error dark:hover:text-dark-error"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>

      {/* Create New Board Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateModalOpen(false)}
        >
          <article
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xl flex flex-col gap-4"
          >
            <header className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  New Board
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Give your board a name before opening the canvas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={handleCreateBoard} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Board Name
                </span>
                <input
                  type="text"
                  autoFocus
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="e.g. System Architecture"
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-md focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>Create Board</span>
                </button>
              </div>
            </form>
          </article>
        </div>
      )}

      {/* Join by Link Modal */}
      {joinModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setJoinModalOpen(false)}
        >
          <article
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-xl flex flex-col gap-4"
          >
            <header className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Join Board by Link
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Paste an invite URL or room UUID to jump straight in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoinModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={handleJoinByLink} className="flex flex-col gap-4">
              <input
                type="text"
                autoFocus
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="https://.../whiteboard?room=... or room UUID"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJoinModalOpen(false)}
                  className="px-4 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!joinInput.trim()}
                  className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md disabled:opacity-50"
                >
                  Join Board
                </button>
              </div>
            </form>
          </article>
        </div>
      )}
    </div>
  );
}
