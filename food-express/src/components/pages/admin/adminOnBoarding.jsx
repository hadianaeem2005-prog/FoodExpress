import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Store, Bike, Plus, Image as ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { getRestaurantImage, saveRestaurantImage } from '../../../utils/restaurantImage';
import '../../../index.css';

export default function AdminOnboarding() {
  const [restaurants, setRestaurants] = useState([]);
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // New Restaurant Form State
  const [resName, setResName] = useState('');
  const [resCity, setResCity] = useState('Lahore');
  const [resAddress, setResAddress] = useState('');
  const [resImageUrl, setResImageUrl] = useState('');
  const [resImageFile, setResImageFile] = useState(null);
  const [resFileKey, setResFileKey] = useState(0);

  // Inline photo editor state for existing restaurants
  const [editingPhotoId, setEditingPhotoId] = useState(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPhotoFile, setEditPhotoFile] = useState(null);
  const [savingPhoto, setSavingPhoto] = useState(false);

  // New Rider Form State
  const [riderName, setRiderName] = useState('');
  const [riderZone, setRiderZone] = useState('Gulberg III');
  const [riderVehicle, setRiderVehicle] = useState('');

  const loadOnboardingData = async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/admin.php?view=onboarding');
      setRestaurants(Array.isArray(data?.restaurants) ? data.restaurants : []);
      setRiders(Array.isArray(data?.riders) ? data.riders : []);
    } catch (err) {
      setNotice(`Could not load onboarding records from database: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await apiFetch('/admin.php?view=onboarding');
        if (!active) return;
        setRestaurants(Array.isArray(data?.restaurants) ? data.restaurants : []);
        setRiders(Array.isArray(data?.riders) ? data.riders : []);
      } catch (err) {
        if (active) {
          setNotice(`Could not load onboarding records from database: ${err.message}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleAddRestaurant = async (e) => {
    e.preventDefault();
    if (!resName.trim()) return;
    setNotice('');
    setSuccessMsg('');

    try {
      let imageUrl = resImageUrl.trim();
      if (resImageFile) {
        const uploaded = await saveRestaurantImage({ file: resImageFile });
        imageUrl = uploaded?.image_url || imageUrl;
      }

      await apiFetch('/admin.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_restaurant',
          name: resName.trim(),
          area_name: resCity.trim() || 'Lahore',
          city: resCity.trim() || 'Lahore',
          address: resAddress.trim(),
          image_url: imageUrl,
        }),
      });
      setResName('');
      setResAddress('');
      setResImageUrl('');
      setResImageFile(null);
      setResFileKey((k) => k + 1);
      setSuccessMsg('Restaurant saved directly to MySQL.');
      await loadOnboardingData();
    } catch (err) {
      setNotice(`Failed to add restaurant: ${err.message}`);
    }
  };

  const openPhotoEditor = (restaurant) => {
    const id = restaurant.restaurant_id ?? restaurant.id;
    setEditingPhotoId(id);
    setEditPhotoUrl(restaurant.image_url || '');
    setEditPhotoFile(null);
  };

  const handleUpdateRestaurantPhoto = async (restaurantId, clear = false) => {
    setNotice('');
    setSuccessMsg('');
    setSavingPhoto(true);
    try {
      await saveRestaurantImage({
        restaurantId,
        imageUrl: editPhotoUrl,
        file: clear ? null : editPhotoFile,
        clear,
      });
      setEditingPhotoId(null);
      setEditPhotoUrl('');
      setEditPhotoFile(null);
      setSuccessMsg(`Updated photo for restaurant #${restaurantId}.`);
      await loadOnboardingData();
    } catch (err) {
      setNotice(`Failed to update photo: ${err.message}`);
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleApproveRestaurant = async (restaurantId) => {
    setNotice('');
    setSuccessMsg('');
    try {
      await apiFetch('/admin.php', {
        method: 'POST',
        body: JSON.stringify({
          type: 'restaurant',
          id: restaurantId,
          decision: 'Approved',
        }),
      });
      setSuccessMsg(`Restaurant #${restaurantId} approved.`);
      await loadOnboardingData();
    } catch (err) {
      setNotice(`Failed to approve restaurant: ${err.message}`);
    }
  };

  const handleAddRider = async (e) => {
    e.preventDefault();
    if (!riderName.trim()) return;
    setNotice('');
    setSuccessMsg('');

    try {
      await apiFetch('/admin.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_rider',
          full_name: riderName.trim(),
          zone: riderZone.trim() || 'Lahore',
          vehicle_info: riderVehicle.trim() || 'Motorcycle',
        }),
      });
      setRiderName('');
      setRiderVehicle('');
      setSuccessMsg('Rider saved directly to MySQL.');
      await loadOnboardingData();
    } catch (err) {
      setNotice(`Failed to register rider: ${err.message}`);
    }
  };

  const handleApproveRider = async (riderId) => {
    setNotice('');
    setSuccessMsg('');
    try {
      await apiFetch('/admin.php', {
        method: 'POST',
        body: JSON.stringify({
          type: 'rider',
          id: riderId,
          decision: 'Approved',
        }),
      });
      setSuccessMsg(`Rider #${riderId} approved.`);
      await loadOnboardingData();
    } catch (err) {
      setNotice(`Failed to approve rider: ${err.message}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <Link to="/admin" style={styles.backLink}>
          <ArrowLeft size={16} /> Back to Admin Dashboard
        </Link>

        <h1 style={styles.title}>
          Partner <span style={{ color: 'var(--primary)' }}>Onboarding</span>
        </h1>
        <p style={styles.subtitle}>
          Register and approve restaurants and delivery riders directly in MySQL
        </p>

        {notice && <div style={styles.errorBanner}>{notice}</div>}
        {successMsg && <div style={styles.successBanner}>{successMsg}</div>}

        {/* Add Restaurant & Rider Forms */}
        <div style={styles.twoCol}>
          <form onSubmit={handleAddRestaurant} style={styles.card}>
            <h3 style={styles.sectionTitle}>
              <Store size={18} color="var(--primary)" /> Onboard Restaurant
            </h3>
            <div style={styles.formStack}>
              <input
                type="text"
                placeholder="Restaurant Name"
                value={resName}
                onChange={(e) => setResName(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="text"
                placeholder="City / Zone (e.g., Lahore)"
                value={resCity}
                onChange={(e) => setResCity(e.target.value)}
                style={styles.input}
              />
              <input
                type="text"
                placeholder="Street Address"
                value={resAddress}
                onChange={(e) => setResAddress(e.target.value)}
                style={styles.input}
              />
              <input
                type="url"
                placeholder="Image URL (optional, e.g. https://...)"
                value={resImageUrl}
                onChange={(e) => setResImageUrl(e.target.value)}
                style={styles.input}
              />
              <label style={styles.fileLabel}>
                <ImageIcon size={15} color="var(--primary)" />
                <span>{resImageFile ? resImageFile.name : 'Or upload photo from laptop (optional)'}</span>
                <input
                  key={resFileKey}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setResImageFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
              </label>
              <button type="submit" style={styles.primaryBtn}>
                <Plus size={16} /> Save Restaurant
              </button>
            </div>
          </form>

          <form onSubmit={handleAddRider} style={styles.card}>
            <h3 style={styles.sectionTitle}>
              <Bike size={18} color="var(--primary)" /> Onboard Rider
            </h3>
            <div style={styles.formStack}>
              <input
                type="text"
                placeholder="Rider Full Name"
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="text"
                placeholder="Delivery Zone (e.g., Gulberg III)"
                value={riderZone}
                onChange={(e) => setRiderZone(e.target.value)}
                style={styles.input}
              />
              <input
                type="text"
                placeholder="Vehicle (e.g., Honda CD-70)"
                value={riderVehicle}
                onChange={(e) => setRiderVehicle(e.target.value)}
                style={styles.input}
              />
              <button type="submit" style={styles.primaryBtn}>
                <Plus size={16} /> Save Rider
              </button>
            </div>
          </form>
        </div>

        {/* Restaurants List */}
        <div style={{ ...styles.card, marginTop: '24px' }}>
          <h3 style={styles.sectionTitle}>Restaurants in Database</h3>
          {loading ? (
            <p style={styles.muted}>Loading restaurants...</p>
          ) : restaurants.length === 0 ? (
            <p style={styles.muted}>No restaurant records returned from database.</p>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>ID</th>
                    <th style={styles.th}>Photo</th>
                    <th style={styles.th}>Name</th>
                    <th style={styles.th}>City / Area</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {restaurants.map((r) => {
                    const id = r.restaurant_id ?? r.id;
                    const statusText = r.approval_status || r.status || 'Approved';
                    const isEditingPhoto = editingPhotoId === id;
                    return (
                      <tr key={id} style={styles.tr}>
                        <td style={styles.td}>#{id}</td>
                        <td style={styles.td}>
                          <img
                            src={getRestaurantImage(r, id)}
                            alt={r.name}
                            style={styles.thumbImg}
                          />
                        </td>
                        <td style={styles.td}><strong>{r.name}</strong></td>
                        <td style={styles.td}>{r.area_name || r.city || '—'}</td>
                        <td style={styles.td}>{statusText}</td>
                        <td style={styles.td}>
                          <div style={styles.actionStack}>
                            <div style={styles.inlineBtns}>
                              {statusText !== 'Approved' && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveRestaurant(id)}
                                  style={styles.approveBtn}
                                >
                                  <CheckCircle2 size={14} /> Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  isEditingPhoto ? setEditingPhotoId(null) : openPhotoEditor(r)
                                }
                                style={styles.photoBtn}
                              >
                                <ImageIcon size={14} /> {isEditingPhoto ? 'Cancel' : 'Change Photo'}
                              </button>
                            </div>
                            {isEditingPhoto && (
                              <div style={styles.photoEditorBox}>
                                <input
                                  type="url"
                                  placeholder="Paste new image URL"
                                  value={editPhotoUrl}
                                  onChange={(e) => setEditPhotoUrl(e.target.value)}
                                  style={styles.miniInput}
                                />
                                <label style={styles.fileLabel}>
                                  <ImageIcon size={14} color="var(--primary)" />
                                  <span>{editPhotoFile ? editPhotoFile.name : 'Choose image file'}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => setEditPhotoFile(e.target.files?.[0] || null)}
                                    style={{ display: 'none' }}
                                  />
                                </label>
                                <div style={styles.inlineBtns}>
                                  <button
                                    type="button"
                                    disabled={savingPhoto}
                                    onClick={() => handleUpdateRestaurantPhoto(id, false)}
                                    style={styles.approveBtn}
                                  >
                                    {savingPhoto ? 'Saving...' : 'Save'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingPhoto}
                                    onClick={() => handleUpdateRestaurantPhoto(id, true)}
                                    style={styles.photoBtn}
                                  >
                                    Reset
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Riders List */}
        <div style={{ ...styles.card, marginTop: '24px' }}>
          <h3 style={styles.sectionTitle}>Riders in Database</h3>
          {loading ? (
            <p style={styles.muted}>Loading riders...</p>
          ) : riders.length === 0 ? (
            <p style={styles.muted}>No rider records returned from database.</p>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>ID</th>
                    <th style={styles.th}>Rider Name</th>
                    <th style={styles.th}>Zone</th>
                    <th style={styles.th}>Vehicle</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {riders.map((rd) => {
                    const id = rd.rider_id ?? rd.id;
                    const statusText = rd.approval_status || rd.status || 'Approved';
                    return (
                      <tr key={id} style={styles.tr}>
                        <td style={styles.td}>#{id}</td>
                        <td style={styles.td}><strong>{rd.full_name || rd.name}</strong></td>
                        <td style={styles.td}>{rd.zone || rd.area_name || '—'}</td>
                        <td style={styles.td}>{rd.vehicle_info || rd.vehicle || '—'}</td>
                        <td style={styles.td}>{statusText}</td>
                        <td style={styles.td}>
                          {statusText !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => handleApproveRider(id)}
                              style={styles.approveBtn}
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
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
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1150px', margin: '0 auto' },
  backLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '14px', marginBottom: '14px' },
  title: { fontSize: '28px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { color: 'var(--text-muted)', fontSize: '14px', margin: '0 0 20px 0' },
  muted: { color: 'var(--text-muted)', margin: 0 },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  successBanner: { backgroundColor: 'var(--primary-soft)', border: '1px solid var(--primary-soft)', color: 'var(--primary)', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  twoCol: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '22px' },
  sectionTitle: { display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '17px', fontWeight: '700', margin: '0 0 16px 0' },
  formStack: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '11px 14px', fontSize: '14px', outline: 'none' },
  fileLabel: { display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--bg-dark)', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', cursor: 'pointer' },
  primaryBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', backgroundColor: 'var(--primary)', color: '#000', border: 'none', borderRadius: '10px', padding: '11px 16px', fontWeight: '700', cursor: 'pointer' },
  approveBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: 'var(--primary)', color: '#000', border: 'none', borderRadius: '8px', padding: '6px 12px', fontWeight: '700', fontSize: '12px', cursor: 'pointer' },
  photoBtn: { display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px 12px', fontWeight: '600', fontSize: '12px', cursor: 'pointer' },
  thumbImg: { width: '48px', height: '36px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-color)' },
  actionStack: { display: 'flex', flexDirection: 'column', gap: '8px' },
  inlineBtns: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  photoEditorBox: { display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '220px', padding: '10px', backgroundColor: 'var(--bg-dark)', borderRadius: '10px', border: '1px solid var(--border-color)' },
  miniInput: { backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px 10px', fontSize: '12px', outline: 'none' },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  th: { padding: '12px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' },
  tr: { borderBottom: '1px solid var(--border-color)' },
  td: { padding: '12px', fontSize: '14px' },
};