import { useEffect, useState } from 'react';
import {
  MapPin,
  CreditCard,
  Wallet,
  Plus,
  CheckCircle2,
  ArrowLeft,
  ShoppingBag,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import { useCart } from '../../../context/cartStore';
import '../../../index.css';

export default function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { cart: ctxCart, restaurant: ctxRestaurant, clearCart } = useCart();

  const cartItems =
    Array.isArray(location.state?.cart) && location.state.cart.length > 0
      ? location.state.cart
      : ctxCart;
  const selectedRestaurant = location.state?.restaurant || ctxRestaurant || null;

  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newAddressText, setNewAddressText] = useState('');
  const [newAddressLabel, setNewAddressLabel] = useState('Home');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function loadAddresses() {
      try {
        const data = await apiFetch('/me.php?section=addresses');
        const list = Array.isArray(data) ? data : data?.addresses || [];
        if (active) {
          setAddresses(list);
          if (list.length > 0) {
            setSelectedAddress(list[0].address_id ?? list[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setErrorMsg(`Could not load saved addresses from database: ${err.message}`);
        }
      } finally {
        if (active) setLoadingAddresses(false);
      }
    }
    loadAddresses();
    return () => {
      active = false;
    };
  }, []);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
    0
  );
  const deliveryFee = cartItems.length > 0 ? 150 : 0;
  const grandTotal = subtotal + deliveryFee;

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!newAddressText.trim()) return;
    setErrorMsg('');

    try {
      const createdRes = await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'add_address',
          label: newAddressLabel,
          details: newAddressText.trim(),
          area: 'Lahore',
        }),
      });
      const createdAddr = createdRes?.address || {
        id: createdRes?.address_id ?? createdRes?.id ?? Date.now(),
        label: newAddressLabel,
        details: newAddressText.trim(),
        area: 'Lahore',
      };
      const newId = createdAddr.address_id ?? createdAddr.id;
      setAddresses((prev) => [...prev, createdAddr]);
      setSelectedAddress(newId);
      setNewAddressText('');
      setShowNewAddress(false);
    } catch (err) {
      setErrorMsg(`Failed to save address to database: ${err.message}`);
    }
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) {
      setErrorMsg('Your cart is empty. Add items from the menu before placing an order.');
      return;
    }

    const chosenAddr =
      addresses.find((a) => (a.address_id ?? a.id) === selectedAddress) || addresses[0] || null;

    if (!chosenAddr) {
      setErrorMsg('Please select or add a delivery address first.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await apiFetch('/cart.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'place_order',
          restaurant_id: selectedRestaurant?.restaurant_id ?? selectedRestaurant?.id ?? 1,
          address_id: chosenAddr.address_id ?? chosenAddr.id,
          delivery_address: chosenAddr.details || chosenAddr.address_line || '',
          payment_method: paymentMethod,
          total_amount: grandTotal,
          items: cartItems,
        }),
      });

      const createdOrderId = res?.order_id ?? res?.id ?? null;
      clearCart();
      navigate(createdOrderId ? `/tracking/${createdOrderId}` : '/tracking', {
        state: {
          orderId: createdOrderId,
          restaurant: selectedRestaurant,
          address: chosenAddr,
          paymentMethod,
          grandTotal,
        },
      });
    } catch (err) {
      setErrorMsg(`Failed to place order in database: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <Link to="/menu" state={{ restaurant: selectedRestaurant }} style={styles.backLink}>
          <ArrowLeft size={16} /> Back to Menu
        </Link>

        <h1 style={styles.pageTitle}>
          Checkout & <span style={{ color: 'var(--primary)' }}>Order Summary</span>
        </h1>

        {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

        <div style={styles.layoutGrid}>
          {/* Left Column: Address & Payment */}
          <div style={styles.leftCol}>
            {/* Delivery Address Section */}
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div style={styles.cardTitleGroup}>
                  <MapPin size={20} color="#CCFF00" />
                  <h3 style={styles.cardTitle}>1. Delivery Address</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewAddress(!showNewAddress)}
                  style={styles.smallAddBtn}
                >
                  <Plus size={14} /> Add New
                </button>
              </div>

              {showNewAddress && (
                <form onSubmit={handleAddAddress} style={styles.newAddrForm}>
                  <select
                    value={newAddressLabel}
                    onChange={(e) => setNewAddressLabel(e.target.value)}
                    style={styles.selectInput}
                  >
                    <option value="Home">Home</option>
                    <option value="Hostel">Hostel</option>
                    <option value="Office">Office</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Enter complete street address & area..."
                    value={newAddressText}
                    onChange={(e) => setNewAddressText(e.target.value)}
                    style={styles.textInput}
                  />
                  <button type="submit" style={styles.saveAddrBtn}>
                    Save
                  </button>
                </form>
              )}

              {loadingAddresses ? (
                <p style={styles.mutedText}>Loading saved addresses...</p>
              ) : addresses.length === 0 ? (
                <p style={styles.mutedText}>
                  No saved addresses in database yet. Click &ldquo;+ Add New&rdquo; above.
                </p>
              ) : (
                <div style={styles.addressList}>
                  {addresses.map((addr) => {
                    const addrId = addr.address_id ?? addr.id;
                    const isSelected = selectedAddress === addrId;
                    return (
                      <div
                        key={addrId}
                        onClick={() => setSelectedAddress(addrId)}
                        style={{
                          ...styles.addressCard,
                          borderColor: isSelected ? 'var(--primary)' : 'var(--border-color)',
                          backgroundColor: isSelected
                            ? 'rgba(204, 255, 0, 0.06)'
                            : 'var(--bg-dark)',
                        }}
                      >
                        <div>
                          <span style={styles.addrBadge}>{addr.label || 'Address'}</span>
                          <p style={styles.addrText}>{addr.details || addr.address_line}</p>
                        </div>
                        {isSelected && <CheckCircle2 size={20} color="#CCFF00" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payment Method Section */}
            <div style={styles.card}>
              <div style={styles.cardTitleGroup}>
                <Wallet size={20} color="#CCFF00" />
                <h3 style={styles.cardTitle}>2. Payment Method</h3>
              </div>

              <div style={styles.paymentOptions}>
                {[
                  { id: 'COD', label: 'Cash on Delivery (COD)', desc: 'Pay cash when rider arrives' },
                  { id: 'Card', label: 'Credit / Debit Card', desc: 'Instant online card payment' },
                  { id: 'JazzCash', label: 'JazzCash', desc: 'Mobile wallet transfer' },
                  { id: 'Easypaisa', label: 'Easypaisa', desc: 'Mobile wallet transfer' },
                ].map((method) => (
                  <div
                    key={method.id}
                    onClick={() => setPaymentMethod(method.id)}
                    style={{
                      ...styles.paymentCard,
                      borderColor:
                        paymentMethod === method.id
                          ? 'var(--primary)'
                          : 'var(--border-color)',
                      backgroundColor:
                        paymentMethod === method.id
                          ? 'rgba(204, 255, 0, 0.06)'
                          : 'var(--bg-dark)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '14px' }}>{method.label}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {method.desc}
                      </div>
                    </div>
                    <CreditCard
                      size={18}
                      color={paymentMethod === method.id ? '#CCFF00' : '#9CA3AF'}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary */}
          <div style={styles.rightCol}>
            <div style={styles.card}>
              <div style={styles.cardTitleGroup}>
                <ShoppingBag size={20} color="#CCFF00" />
                <h3 style={styles.cardTitle}>Your Order</h3>
              </div>

              {selectedRestaurant?.name && (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  From:{' '}
                  <strong style={{ color: 'var(--text-main)' }}>{selectedRestaurant.name}</strong>
                </div>
              )}

              {cartItems.length === 0 ? (
                <p style={styles.mutedText}>
                  No items in cart. <Link to="/menu" style={{ color: 'var(--primary)' }}>Browse Menu</Link>
                </p>
              ) : (
                <>
                  <div style={styles.itemList}>
                    {cartItems.map((item) => (
                      <div key={item.id ?? item.item_id} style={styles.summaryRow}>
                        <span>
                          <strong style={{ color: 'var(--primary)' }}>{item.qty}x</strong>{' '}
                          {item.name}
                        </span>
                        <span>Rs. {Number(item.price) * Number(item.qty)}</span>
                      </div>
                    ))}
                  </div>

                  <div style={styles.divider} />

                  <div style={styles.summaryRow}>
                    <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                    <span>Rs. {subtotal}</span>
                  </div>
                  <div style={styles.summaryRow}>
                    <span style={{ color: 'var(--text-muted)' }}>Delivery Fee</span>
                    <span>Rs. {deliveryFee}</span>
                  </div>

                  <div style={styles.divider} />

                  <div style={styles.totalRow}>
                    <span>Grand Total</span>
                    <span style={{ color: 'var(--primary)' }}>Rs. {grandTotal}</span>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handlePlaceOrder}
                    style={styles.placeOrderBtn}
                  >
                    {submitting ? 'Placing Order...' : `Place Order • Rs. ${grandTotal}`}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', padding: '30px 20px 60px 20px' },
  wrapper: { maxWidth: '1100px', margin: '0 auto' },
  backLink: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '14px', marginBottom: '16px' },
  pageTitle: { fontSize: '30px', fontWeight: '800', margin: '0 0 20px 0' },
  mutedText: { color: 'var(--text-muted)', fontSize: '14px', margin: 0 },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.4)', color: '#FF8585', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '20px' },
  layoutGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px', alignItems: 'start' },
  leftCol: { display: 'flex', flexDirection: 'column', gap: '20px' },
  rightCol: { position: 'sticky', top: '80px' },
  card: { backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '18px', padding: '24px' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  cardTitleGroup: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' },
  cardTitle: { fontSize: '18px', fontWeight: '700', margin: 0 },
  smallAddBtn: { display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: 'rgba(204, 255, 0, 0.12)', color: 'var(--primary)', border: '1px solid rgba(204, 255, 0, 0.3)', padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' },
  newAddrForm: { display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' },
  selectInput: { backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px', fontSize: '13px' },
  textInput: { flex: 1, minWidth: '180px', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', outline: 'none' },
  saveAddrBtn: { backgroundColor: 'var(--primary)', color: '#000000', border: 'none', borderRadius: '10px', padding: '10px 16px', fontWeight: '700', cursor: 'pointer' },
  addressList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  addressCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderRadius: '12px', border: '1px solid', cursor: 'pointer', transition: 'all 0.2s ease' },
  addrBadge: { backgroundColor: 'var(--primary)', color: '#000000', fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px' },
  addrText: { margin: '6px 0 0 0', fontSize: '14px' },
  paymentOptions: { display: 'flex', flexDirection: 'column', gap: '12px' },
  paymentCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderRadius: '12px', border: '1px solid', cursor: 'pointer' },
  itemList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  summaryRow: { display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '8px' },
  divider: { height: '1px', backgroundColor: 'var(--border-color)', margin: '16px 0' },
  totalRow: { display: 'flex', justifyContent: 'space-between', fontSize: '18px', fontWeight: '800', marginBottom: '20px' },
  placeOrderBtn: { width: '100%', backgroundColor: 'var(--primary)', color: '#000000', border: 'none', padding: '14px', borderRadius: '12px', fontSize: '15px', fontWeight: '800', cursor: 'pointer' },
};