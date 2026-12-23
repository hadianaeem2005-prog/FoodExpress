import { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, ArrowLeft, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

function normalizeItem(raw, idx) {
  const isAvailable =
    raw.is_available === undefined
      ? raw.available === undefined
        ? true
        : Boolean(raw.available)
      : Boolean(Number(raw.is_available));

  return {
    id: raw.item_id ?? raw.id ?? idx + 1,
    name: raw.name ?? raw.title ?? `Item #${idx + 1}`,
    category: raw.category ?? 'General',
    price: Number(raw.price ?? 0) || 0,
    available: isAvailable,
  };
}

export default function ManageMenu() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Burgers');
  const [newPrice, setNewPrice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadMenu() {
      try {
        const data = await apiFetch('/menu.php?scope=owner');
        const list = Array.isArray(data) ? data : data?.items || data?.menu || [];
        if (active && Array.isArray(list)) {
          setItems(list.map(normalizeItem));
        }
      } catch (err) {
        if (active) {
          setNotice(`Could not load menu items: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadMenu();
    return () => {
      active = false;
    };
  }, []);

  // CREATE
  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !newPrice) return;
    setNotice('');

    const payload = {
      action: 'create',
      name: newName.trim(),
      category: newCategory,
      price: Number(newPrice),
      is_available: 1,
    };

    try {
      const createdRes = await apiFetch('/menu.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const created = normalizeItem(
        createdRes?.item || createdRes || { ...payload, id: Date.now() },
        0
      );
      setItems((prev) => [created, ...prev]);
    } catch {
      const created = {
        id: Date.now(),
        name: newName.trim(),
        category: newCategory,
        price: Number(newPrice),
        available: true,
      };
      setItems((prev) => [created, ...prev]);
      setNotice('Backend not connected yet — dish added in local preview.');
    }

    setNewName('');
    setNewPrice('');
  };

  // TOGGLE AVAILABILITY
  const toggleAvailability = async (id) => {
    setNotice('');
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const nextAvailable = !target.available;

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, available: nextAvailable } : item))
    );

    try {
      await apiFetch('/menu.php', {
        method: 'PATCH',
        body: JSON.stringify({
          item_id: id,
          is_available: nextAvailable ? 1 : 0,
        }),
      });
    } catch {
      // Local state already updated for preview mode
    }
  };

  // UPDATE PRICE
  const startEdit = (item) => {
    setEditingId(item.id);
    setEditPrice(item.price);
  };

  const saveEdit = async (id) => {
    const nextPrice = Number(editPrice);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) return;
    setNotice('');

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, price: nextPrice } : item))
    );
    setEditingId(null);

    try {
      await apiFetch('/menu.php', {
        method: 'PATCH',
        body: JSON.stringify({
          item_id: id,
          price: nextPrice,
        }),
      });
    } catch {
      // Local state already updated for preview mode
    }
  };

  // DELETE
  const handleDelete = async (id) => {
    setNotice('');
    try {
      await apiFetch(`/menu.php?item_id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      const msg = String(err?.message || '');
      const isOffline =
        msg.toLowerCase().includes('failed to fetch') ||
        msg.includes('404') ||
        msg.includes('500') ||
        msg.includes('Request failed');

      if (isOffline) {
        setItems((prev) => prev.filter((item) => item.id !== id));
        setNotice('Backend not connected yet — dish removed in local preview.');
      } else {
        setNotice(
          msg ||
            'Could not delete this dish (it may already be linked to past orders; try marking it Out of Stock instead).'
        );
      }
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <Link to="/owner" style={styles.backLink}>
          <ArrowLeft size={16} /> Back to Owner Dashboard
        </Link>

        <h1 style={styles.title}>
          Menu Item <span style={{ color: 'var(--primary)' }}>Management (CRUD)</span>
        </h1>
        <p style={styles.subtitle}>Add new dishes, update pricing, delete items, or toggle stock availability</p>

        {notice && <div style={styles.noticeBanner}>{notice}</div>}

        {/* Add New Item Form */}
        <form onSubmit={handleAddItem} style={styles.addCard}>
          <input
            type="text"
            placeholder="Dish Name (e.g., Chicken Tikka Pizza)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={styles.input}
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={styles.select}
          >
            <option value="Starters">Starters</option>
            <option value="Mains">Mains</option>
            <option value="Sides">Sides</option>
            <option value="Drinks">Drinks</option>
            <option value="Desserts">Desserts</option>
            <option value="Burgers">Burgers</option>
            <option value="Pizza">Pizza</option>
            <option value="Deals">Deals</option>
          </select>
          <input
            type="number"
            placeholder="Price (Rs.)"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            style={{ ...styles.input, maxWidth: '150px' }}
          />
          <button type="submit" style={styles.addBtn}>
            <Plus size={16} /> Add Dish
          </button>
        </form>

        {/* Menu Table */}
        <div style={styles.card}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Item Name</th>
                <th style={styles.th}>Category</th>
                <th style={styles.th}>Price</th>
                <th style={styles.th}>Availability</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ ...styles.td, color: 'var(--text-muted)' }}>
                    Loading menu items from MySQL...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ ...styles.td, color: 'var(--text-muted)' }}>
                    No dishes added yet. Use the form above to add your first menu item.
                  </td>
                </tr>
              ) : items.map((item) => (
                <tr key={item.id} style={styles.tr}>
                  <td style={styles.td}><strong>{item.name}</strong></td>
                  <td style={styles.td}>
                    <span style={styles.catBadge}>{item.category}</span>
                  </td>
                  <td style={styles.td}>
                    {editingId === item.id ? (
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input
                          type="number"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          style={styles.smallInput}
                        />
                        <button type="button" onClick={() => saveEdit(item.id)} style={styles.iconActionSave}>
                          <Check size={14} />
                        </button>
                        <button type="button" onClick={() => setEditingId(null)} style={styles.iconActionCancel}>
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--primary)', fontWeight: '700' }}>Rs. {item.price}</span>
                    )}
                  </td>
                  <td style={styles.td}>
                    <button
                      type="button"
                      onClick={() => toggleAvailability(item.id)}
                      style={{
                        ...styles.toggleBtn,
                        backgroundColor: item.available ? 'var(--primary-soft)' : 'rgba(255, 107, 107, 0.15)',
                        color: item.available ? 'var(--primary)' : '#FF6B6B',
                        borderColor: item.available ? 'var(--primary)' : '#FF6B6B',
                      }}
                    >
                      {item.available ? '● In Stock' : '○ Out of Stock'}
                    </button>
                  </td>
                  <td style={styles.td}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => startEdit(item)} style={styles.editBtn} title="Edit Price">
                        <Edit3 size={15} />
                      </button>
                      <button type="button" onClick={() => handleDelete(item.id)} style={styles.deleteBtn} title="Delete Item">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    padding: '30px 20px 60px 20px',
  },
  wrapper: {
    maxWidth: '1050px',
    margin: '0 auto',
  },
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    color: 'var(--text-muted)',
    textDecoration: 'none',
    fontSize: '14px',
    marginBottom: '14px',
  },
  title: {
    fontSize: '28px',
    fontWeight: '800',
    margin: '0 0 6px 0',
  },
  subtitle: {
    color: 'var(--text-muted)',
    fontSize: '14px',
    margin: '0 0 20px 0',
  },
  noticeBanner: {
    backgroundColor: 'var(--primary-soft)',
    border: '1px solid var(--primary-soft)',
    color: 'var(--primary)',
    padding: '12px 16px',
    borderRadius: '12px',
    fontSize: '13px',
    marginBottom: '20px',
  },
  addCard: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    padding: '18px',
    borderRadius: '16px',
    marginBottom: '24px',
  },
  input: {
    flex: 1,
    minWidth: '200px',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '11px 14px',
    fontSize: '14px',
    outline: 'none',
  },
  select: {
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '11px 14px',
    fontSize: '14px',
  },
  addBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'var(--primary)',
    color: '#000000',
    border: 'none',
    borderRadius: '10px',
    padding: '11px 20px',
    fontWeight: '700',
    cursor: 'pointer',
  },
  card: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '18px',
    padding: '20px',
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  th: {
    padding: '12px',
    borderBottom: '1px solid var(--border-color)',
    color: 'var(--text-muted)',
    fontSize: '13px',
  },
  tr: {
    borderBottom: '1px solid var(--border-color)',
  },
  td: {
    padding: '14px 12px',
    fontSize: '14px',
  },
  catBadge: {
    backgroundColor: 'var(--bg-dark)',
    border: '1px solid var(--border-color)',
    padding: '4px 10px',
    borderRadius: '8px',
    fontSize: '12px',
  },
  toggleBtn: {
    border: '1px solid',
    borderRadius: '20px',
    padding: '5px 12px',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer',
  },
  editBtn: {
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--border-color)',
    padding: '8px',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  deleteBtn: {
    backgroundColor: 'rgba(220, 53, 69, 0.15)',
    color: '#FF6B6B',
    border: '1px solid rgba(220, 53, 69, 0.3)',
    padding: '8px',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  smallInput: {
    width: '80px',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    border: '1px solid var(--primary)',
    borderRadius: '6px',
    padding: '4px 8px',
  },
  iconActionSave: {
    backgroundColor: 'var(--primary)',
    color: '#000',
    border: 'none',
    borderRadius: '6px',
    padding: '5px',
    cursor: 'pointer',
  },
  iconActionCancel: {
    backgroundColor: '#333',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    padding: '5px',
    cursor: 'pointer',
  },
};