import { useState } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Lock,
  ArrowRight,
  ShoppingBag,
  Store,
  Bike,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole, useAuth } from '../../../context/authStore';
import { validateEmail, validatePassword, validatePhone } from '../../../utils/authValidation';
import GoogleSignInButton from '../../GoogleSignInButton';
import '../../../index.css';

const REGISTER_ROLES = [
  { value: 'customer', label: 'Customer', icon: ShoppingBag },
  { value: 'restaurant', label: 'Restaurant Owner', icon: Store },
  { value: 'rider', label: 'Delivery Rider', icon: Bike },
];

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { register } = useAuth();

  const [role, setRole] = useState(() => {
    const incoming = location.state?.role;
    return ['customer', 'restaurant', 'rider'].includes(incoming) ? incoming : 'customer';
  });
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    restaurantName: '',
    cuisine: 'Fast Food & Grill',
    restaurantImageUrl: '',
    zone: 'Gulberg III, Lahore',
    vehicleInfo: 'Honda CD-70',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleChange = (field) => (e) => {
    setFormData((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const emailErr = validateEmail(formData.email);
    if (emailErr) {
      setFeedback({ type: 'error', text: emailErr });
      return;
    }

    const phoneErr = validatePhone(formData.phone);
    if (phoneErr) {
      setFeedback({ type: 'error', text: phoneErr });
      return;
    }

    const pwErr = validatePassword(formData.password);
    if (pwErr) {
      setFeedback({ type: 'error', text: pwErr });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setFeedback({
        type: 'error',
        text: 'Passwords do not match. Please re-enter both fields.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        role,
        full_name: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim() || 'Lahore',
        restaurant_name: formData.restaurantName.trim(),
        cuisine: formData.cuisine.trim(),
        image_url: formData.restaurantImageUrl.trim(),
        zone: formData.zone.trim(),
        vehicle_info: formData.vehicleInfo.trim(),
        password: formData.password,
        confirm_password: formData.confirmPassword,
      });

      if (res?.requires_verification) {
        navigate('/verify-email', {
          replace: true,
          state: { email: res.email || formData.email.trim() },
        });
        return;
      }

      const actualRole = res?.user?.role || role;
      navigate(getHomeRouteForRole(actualRole), { replace: true });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not create account. Please check your details.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.brandLogo}>
          Food <span style={{ color: 'var(--primary)' }}>Express</span>
        </div>

        <h1 style={styles.title}>
          Create <span style={{ color: 'var(--primary)' }}>Account</span>
        </h1>
        <p style={styles.subtitle}>
          Choose your role, create your FoodExpress account, and verify your email
        </p>

        {feedback && (
          <div
            style={{
              ...styles.feedbackBox,
              ...(feedback.type === 'error' ? styles.errorBox : styles.successBox),
            }}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Account Role</label>
            <div style={styles.roleRow}>
              {REGISTER_ROLES.map((opt) => {
                const Icon = opt.icon;
                const active = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRole(opt.value)}
                    style={{
                      ...styles.roleBtn,
                      borderColor: active ? 'var(--primary)' : 'var(--border-color)',
                      backgroundColor: active
                        ? 'rgba(204, 255, 0, 0.14)'
                        : 'var(--bg-dark)',
                      color: active ? 'var(--primary)' : 'var(--text-main)',
                    }}
                  >
                    <Icon size={15} /> {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Full Name</label>
            <div style={styles.inputWrapper}>
              <User size={18} color="#9CA3AF" />
              <input
                type="text"
                required
                placeholder="Your full name"
                value={formData.fullName}
                onChange={handleChange('fullName')}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Email Address</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} color="#9CA3AF" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange('email')}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Phone Number</label>
            <div style={styles.inputWrapper}>
              <Phone size={18} color="#9CA3AF" />
              <input
                type="tel"
                required
                placeholder="0300-1234567"
                value={formData.phone}
                onChange={handleChange('phone')}
                style={styles.input}
              />
            </div>
          </div>

          {role === 'restaurant' && (
            <>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Restaurant Name</label>
                <div style={styles.inputWrapper}>
                  <Store size={18} color="#9CA3AF" />
                  <input
                    type="text"
                    required
                    placeholder="e.g., Spice Kitchen"
                    value={formData.restaurantName}
                    onChange={handleChange('restaurantName')}
                    style={styles.input}
                  />
                </div>
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Cuisine Type</label>
                <div style={styles.inputWrapper}>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Fast Food & Pizza"
                    value={formData.cuisine}
                    onChange={handleChange('cuisine')}
                    style={styles.input}
                  />
                </div>
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Restaurant Image URL (Optional)</label>
                <div style={styles.inputWrapper}>
                  <input
                    type="url"
                    placeholder="https://example.com/restaurant.jpg"
                    value={formData.restaurantImageUrl}
                    onChange={handleChange('restaurantImageUrl')}
                    style={styles.input}
                  />
                </div>
              </div>
            </>
          )}

          {role === 'rider' && (
            <>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Delivery Zone</label>
                <div style={styles.inputWrapper}>
                  <MapPin size={18} color="#9CA3AF" />
                  <input
                    type="text"
                    required
                    placeholder="e.g., Gulberg III, Lahore"
                    value={formData.zone}
                    onChange={handleChange('zone')}
                    style={styles.input}
                  />
                </div>
              </div>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Vehicle Info</label>
                <div style={styles.inputWrapper}>
                  <Bike size={18} color="#9CA3AF" />
                  <input
                    type="text"
                    required
                    placeholder="e.g., Honda CD-70"
                    value={formData.vehicleInfo}
                    onChange={handleChange('vehicleInfo')}
                    style={styles.input}
                  />
                </div>
              </div>
            </>
          )}

          <div style={styles.inputGroup}>
            <label style={styles.label}>
              {role === 'restaurant' ? 'Restaurant Address' : 'Address'}
            </label>
            <div style={styles.inputWrapper}>
              <MapPin size={18} color="#9CA3AF" />
              <input
                type="text"
                required
                placeholder="Street, block, area, city"
                value={formData.address}
                onChange={handleChange('address')}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Password (min 8 chars, letters + numbers)</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} color="#9CA3AF" />
              <input
                type="password"
                required
                placeholder="At least 8 chars with letters & numbers"
                value={formData.password}
                onChange={handleChange('password')}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Confirm Password</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} color="#9CA3AF" />
              <input
                type="password"
                required
                placeholder="Re-enter your password"
                value={formData.confirmPassword}
                onChange={handleChange('confirmPassword')}
                style={styles.input}
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting ? 'Creating Account...' : 'Create Account'} <ArrowRight size={17} />
          </button>
        </form>

        <div style={styles.dividerRow}>
          <span style={styles.dividerLine} />
          <span style={styles.dividerText}>or</span>
          <span style={styles.dividerLine} />
        </div>

        <GoogleSignInButton
          role={role}
          onSuccess={(res) => {
            const actualRole = res?.user?.role || role;
            navigate(getHomeRouteForRole(actualRole), { replace: true });
          }}
          onError={(msg) => setFeedback({ type: 'error', text: msg })}
        />

        <p style={styles.footerText}>
          Already have an account?{' '}
          <Link to="/login" style={styles.link}>
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: 'calc(100vh - 60px)', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px 20px' },
  card: { width: '100%', maxWidth: '500px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '20px', padding: '32px' },
  brandLogo: { display: 'inline-block', fontSize: '20px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '12px' },
  title: { fontSize: '26px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 20px 0' },
  feedbackBox: { padding: '12px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '18px', border: '1px solid' },
  errorBox: { backgroundColor: 'rgba(255, 107, 107, 0.12)', borderColor: 'rgba(255, 107, 107, 0.4)', color: '#FF8585' },
  successBox: { backgroundColor: 'rgba(204, 255, 0, 0.12)', borderColor: 'rgba(204, 255, 0, 0.4)', color: 'var(--primary)' },
  form: { display: 'flex', flexDirection: 'column', gap: '14px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)' },
  roleRow: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' },
  roleBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px 8px', borderRadius: '10px', border: '1px solid', fontSize: '12px', fontWeight: '700', cursor: 'pointer' },
  inputWrapper: { display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0 12px' },
  input: { flex: 1, background: 'transparent', border: 'none', color: 'var(--text-main)', padding: '11px 0', fontSize: '14px', outline: 'none' },
  submitBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000', border: 'none', borderRadius: '12px', padding: '13px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '6px' },
  dividerRow: { display: 'flex', alignItems: 'center', gap: '12px', margin: '16px 0' },
  dividerLine: { flex: 1, height: '1px', backgroundColor: 'var(--border-color)' },
  dividerText: { fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase' },
  footerText: { marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' },
  link: { color: 'var(--primary)', textDecoration: 'none', fontWeight: '700' },
};
