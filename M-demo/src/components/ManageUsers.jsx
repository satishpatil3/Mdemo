import { useState, useEffect, useMemo } from "react";
import { getAllUsers, updateUserArchiveStatus, deleteUser, normalizeEmail } from "../services/userService";
import { toast } from "../context/ToastContext";
import { useAuth } from "../hooks/useAuth";

function ManageUsers({
  onClose,
  statusFilter: externalStatusFilter,
  searchQuery: externalSearchQuery,
  refreshTrigger = 0,
  compact = false,
  onUsersChanged
}) {
  const { user: currentUser } = useAuth();
  const currentEmail = normalizeEmail(currentUser?.email);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [localStatusFilter, setLocalStatusFilter] = useState("active");
  const [localSearchQuery, setLocalSearchQuery] = useState("");

  const statusFilter = externalStatusFilter ?? localStatusFilter;
  const searchQuery = externalSearchQuery ?? localSearchQuery;
  const showInternalControls = externalStatusFilter === undefined && externalSearchQuery === undefined;

  const loadUsers = async () => {
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    getAllUsers()
      .then((data) => {
        if (!ignore) {
          setUsers(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          toast.error(err.message);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [refreshTrigger]);

  const handleArchiveToggle = async (targetUser) => {
    const targetEmail = normalizeEmail(targetUser?.email);
    const nextArchived = !targetUser?.isArchived;

    // Prevent archiving own logged-in account
    if (nextArchived && targetEmail === currentEmail) {
      toast.error("You cannot archive your own account while logged in.");
      return;
    }

    // Ensure system always keeps at least one active Admin
    const activeAdminCount = users.filter((u) => !u.isArchived && u.role === "admin").length;
    if (nextArchived && targetUser?.role === "admin" && activeAdminCount <= 1) {
      toast.error("Cannot archive the last remaining active Admin account.");
      return;
    }

    try {
      await updateUserArchiveStatus(targetUser.id, nextArchived);
      toast.success(
        nextArchived
          ? `User "${targetUser.name || targetUser.email}" moved to Archived Users`
          : `User "${targetUser.name || targetUser.email}" restored to Active Users`
      );
      await loadUsers();
      if (onUsersChanged) onUsersChanged();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async (id) => {
    const targetUser = users.find((u) => u.id === id);
    const targetEmail = normalizeEmail(targetUser?.email);

    // Prevent deleting own logged-in account
    if (targetEmail === currentEmail) {
      toast.error("You cannot delete your own account while logged in.");
      return;
    }

    // Ensure system always keeps at least one Admin
    const adminCount = users.filter((u) => u.role === "admin").length;
    if (targetUser?.role === "admin" && adminCount <= 1) {
      toast.error("Cannot delete the last remaining Admin account. The system requires at least one active Admin.");
      return;
    }

    if (window.confirm(`Are you sure you want to delete ${targetUser?.name || targetUser?.email || "this user"}?`)) {
      try {
        await deleteUser(id);
        toast.success("User deleted successfully");
        await loadUsers();
        if (onUsersChanged) onUsersChanged();
      } catch (error) {
        toast.error(error.message);
      }
    }
  };

  const displayedUsers = useMemo(() => {
    if (!compact) return users || [];
    const q = (searchQuery || "").trim().toLowerCase();
    return (users || []).filter((u) => {
      const matchesStatus = statusFilter === "archived" ? Boolean(u.isArchived) : !u.isArchived;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.role && u.role.toLowerCase().includes(q))
      );
    });
  }, [users, statusFilter, searchQuery, compact]);

  return (
    <div className={compact ? "" : "bg-white rounded-xl shadow-md p-6 border border-slate-200"}>
      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Manage Users</h2>
            <p className="text-gray-500 text-sm mt-1">
              View registered and pending users, or archive/activate accounts.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {showInternalControls && (
              <>
                <input
                  type="text"
                  placeholder="Search"
                  value={localSearchQuery}
                  onChange={(e) => setLocalSearchQuery(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <select
                  value={localStatusFilter}
                  onChange={(e) => setLocalStatusFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="active">Active Users</option>
                  <option value="archived">Archived Users</option>
                </select>
              </>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-xl text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500 py-4 text-sm">Loading users...</p>
      ) : displayedUsers.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-slate-200">
          <p className="text-slate-600 font-medium text-sm">
            {!compact
              ? "No users found."
              : searchQuery
              ? `No ${statusFilter} users matched "${searchQuery}".`
              : statusFilter === "archived"
              ? "No archived users found."
              : "No active users found."}
          </p>
        </div>
      ) : compact ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {displayedUsers.map((u) => (
            <div
              key={u.id}
              className="bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-sm hover:border-slate-300 transition overflow-hidden flex flex-col justify-between min-w-0 min-h-[108px]"
            >
              <div className="p-4 flex items-start justify-between gap-2.5 min-w-0">
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-slate-900 truncate" title={u.name || "N/A"}>
                    {u.name || "N/A"}
                  </h4>
                  <p className="text-xs text-slate-500 truncate mt-0.5" title={u.email}>
                    {u.email}
                  </p>
                </div>
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    u.isArchived
                      ? "bg-amber-100/80 text-amber-700"
                      : "bg-emerald-100/80 text-emerald-700"
                  }`}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                  </svg>
                </div>
              </div>

              {u.isArchived && (
                <div className="bg-slate-500 text-white px-4 py-2 flex items-center justify-between text-xs font-semibold">
                  <span>Archived</span>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(u)}
                    className="bg-white/20 hover:bg-emerald-500 text-white px-2.5 py-0.5 rounded transition cursor-pointer"
                  >
                    Activate
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-slate-50 text-slate-700">
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {displayedUsers.map((u) => {
                const isSelf = normalizeEmail(u.email) === currentEmail;

                return (
                  <tr key={u.id} className="border-b hover:bg-slate-50">
                    <td className="p-3 font-medium">{u.name || "N/A"}</td>
                    <td className="p-3 text-gray-600">{u.email}</td>
                    <td className="p-3">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                          u.role === "pro"
                            ? "bg-purple-100 text-purple-700"
                            : u.role === "admin"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {u.role || "plus"}
                      </span>
                    </td>
                    <td className="p-3">
                      {u.isSignedUp ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          ✓ Signed Up
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          ⏳ Signup Pending
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {isSelf ? (
                        <span
                          className="text-xs bg-slate-100 text-slate-500 border border-slate-200 px-2.5 py-1 rounded font-semibold inline-block"
                          title="You cannot archive or delete your own active account"
                        >
                          You (Active Admin)
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          {u.isArchived ? (
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(u)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded text-xs font-semibold cursor-pointer"
                            >
                              Activate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(u)}
                              className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded text-xs font-semibold cursor-pointer"
                            >
                              Archive
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-xs font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default ManageUsers;
