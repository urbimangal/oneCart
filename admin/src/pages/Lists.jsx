import React, { useContext, useEffect, useState } from "react";
import Sidebar from "../component/Sidebar";
import Nav from "../component/Nav";
import axios from "axios";
import { AuthDataContext } from "../context/authContext";
import { FaBoxes, FaTrashAlt, FaStore, FaSearch } from "react-icons/fa";
import { MdRefresh } from "react-icons/md";

function Lists() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const { serverUrl } = useContext(AuthDataContext);

  const fetchList = async () => {
    try {
      setLoading(true);
      setError("");
      let url = `${serverUrl}/api/admin/products?limit=50`;
      if (statusFilter !== "all") url += `&status=${statusFilter}`;
      if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

      const result = await axios.get(url, { withCredentials: true });
      if (result.data.success) {
        setList(result.data.products || []);
      } else {
        // Fallback for legacy list
        setList(Array.isArray(result.data) ? result.data : []);
      }
    } catch (err) {
      console.error("fetchList error:", err);
      setError(err.response?.data?.message || "Failed to load product catalog.");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      setActionLoading(true);
      await axios.put(
        `${serverUrl}/api/admin/products/${id}/status`,
        { status: newStatus },
        { withCredentials: true }
      );
      fetchList();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update product status.");
    } finally {
      setActionLoading(false);
    }
  };

  const removeProduct = async (id, name) => {
    if (!window.confirm(`Are you sure you want to permanently remove '${name}'?`)) return;
    try {
      setActionLoading(true);
      await axios.delete(`${serverUrl}/api/admin/products/${id}`, { withCredentials: true });
      fetchList();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to remove product.");
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchList();
  };

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-[black] to-[#122222] text-white flex flex-col">
      <Nav />
      <div className="flex flex-1 pt-[70px]">
        <Sidebar />
        <main className="flex-1 ml-0 md:ml-[18%] p-6 md:p-10 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-800 gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
                <FaBoxes className="text-teal-400" />
                Product Catalog & Moderation
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                Platform-wide product oversight: adjust status (active, draft, archived), inspect vendor ownership, and moderate listings.
              </p>
            </div>

            <button
              onClick={fetchList}
              disabled={loading}
              title="Refresh Products"
              className="p-2.5 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-300 transition-colors self-start md:self-auto cursor-pointer"
            >
              <MdRefresh className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Controls: Search and Status Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 my-6">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
              <input
                type="text"
                placeholder="Search products by title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-gray-900/90 border border-gray-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-teal-400"
              />
              <FaSearch className="w-4 h-4 text-gray-500 absolute left-3.5 top-3.5" />
            </form>

            <div className="flex items-center gap-2">
              {["all", "active", "draft", "out_of_stock", "archived"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-all cursor-pointer ${
                    statusFilter === st
                      ? "bg-[#357a7e] text-white border-teal-500"
                      : "bg-gray-900 border-gray-800 text-gray-400 hover:text-white"
                  }`}
                >
                  {st.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm">
              {error}
            </div>
          )}

          {/* Products List */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-gray-400 text-sm mt-3">Loading product catalog...</p>
            </div>
          ) : list.length === 0 ? (
            <div className="bg-[#121f22]/70 border border-gray-800 rounded-2xl p-12 text-center">
              <FaBoxes className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-gray-200">No Products Found</h3>
              <p className="text-gray-400 text-sm mt-1">Try adjusting your search terms or filter selection.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {list.map((item) => (
                <div
                  key={item._id}
                  className="bg-[#121f22]/90 border border-gray-800 rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-gray-700 transition-all shadow-lg"
                >
                  {/* Product Info */}
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <img
                      src={item.image1 || item.images?.[0]?.url || "https://placehold.co/100"}
                      alt={item.name}
                      className="w-16 h-16 md:w-20 md:h-20 object-cover rounded-xl bg-gray-800 border border-gray-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-gray-100 truncate">{item.name}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400 mt-1">
                        <span className="text-teal-300 font-semibold">₹ {item.price}</span>
                        <span>•</span>
                        <span>Category: <strong className="text-gray-300">{item.category}</strong></span>
                        <span>•</span>
                        <span>Stock: <strong className={item.stock > 0 ? "text-emerald-400" : "text-rose-400"}>{item.stock}</strong></span>
                      </div>
                      {item.seller && (
                        <p className="flex items-center gap-1.5 text-xs text-gray-400 mt-1">
                          <FaStore className="text-teal-400" />
                          Seller: <strong className="text-gray-300">{item.seller.name || item.seller.email}</strong>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Moderation Controls */}
                  <div className="flex items-center gap-3 self-end md:self-auto">
                    <div className="flex flex-col items-end gap-1">
                      <label className="text-[10px] uppercase font-bold text-gray-500">Moderation Status</label>
                      <select
                        value={item.status || "active"}
                        disabled={actionLoading}
                        onChange={(e) => handleStatusChange(item._id, e.target.value)}
                        className="bg-gray-900 border border-gray-700 text-xs text-white rounded-lg px-3 py-1.5 focus:outline-none focus:border-teal-400 cursor-pointer"
                      >
                        <option value="active">Active (Live)</option>
                        <option value="draft">Draft (Hidden)</option>
                        <option value="out_of_stock">Out of Stock</option>
                        <option value="archived">Archived (Locked)</option>
                      </select>
                    </div>

                    <button
                      onClick={() => removeProduct(item._id, item.name)}
                      disabled={actionLoading}
                      title="Permanently Delete Product"
                      className="p-2.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800 transition-colors cursor-pointer mt-3 md:mt-0"
                    >
                      <FaTrashAlt className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default Lists;
