import React, { useState } from 'react';
import { User, Mail, Phone, MapPin, Lock, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../api/client';
import '../../../index.css';

export default function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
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

    if (formData.password !== formData.confirmPassword) {
      setFeedback({
        type: 'error',
        text: 'Passwords do not match. Please re-enter both fields.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/me.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'register',
          role: 'customer',
          full_name: formData.fullName.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          address: formData.address.trim(),
          password: formData.password,
        }),
      });
      setFeedback({
        type: 'info',
        text: `Account created for ${formData.fullName.trim()}. Redirecting to sign in...`,
      });
      setTimeout(() => navigate('/login'), 700);
    } catch (err) {
      const msg = String(err?.message || '');
      const isNetworkOrMissingEndpoint =
        msg.toLowerCase().includes('failed to fetch') ||
        msg.includes('404') ||
        msg.includes('500') ||
        msg.includes('Request failed');

      if (isNetworkOrMissingEndpoint) {
        setFeedback({
          type: 'info',
          text: `Backend not connected yet — preview account created for ${formData.fullName.trim()}. Heading to login...`,
        });
        setTimeout(() => navigate('/login'), 800);
      } else {
        setFeedback({
          type: 'error',
          text: msg || 'Could not create account. Please check your details.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <Link to="/" style={styles.brandLogo}>
          Food <span style={{ color: 'var(--primary)' }}>Express</span>
        </Link>

        <h1 style={styles.title}>
          Create <span style={{ color: 'var(--primary)' }}>Account</span>
        </h1>
        <p style={styles.subtitle}>
          Join FoodExpress to discover top restaurants and fast delivery in Lahore
        </p>

        {feedback && (
          <div
            style={{
              ...styles.feedbackBox,
              ...(feedback.type === 'error'
                ? styles.errorBox
                : styles.infoBox),
            }}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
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

          <div style={styles.row}>
            <div style={{ ...styles.inputGroup, flex: 1 }}>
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

            <div style={{ ...styles.inputGroup, flex: 1 }}>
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
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Default Delivery Address</label>
            <div style={styles.inputWrapper}>
              <MapPin size={18} color="#9CA3AF" />
              <input
                type="text"
                required
                placeholder="Street, block, or area in Lahore"
                value={formData.address}
                onChange={handleChange('address')}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.row}>
            <div style={{ ...styles.inputGroup, flex: 1 }}>
              <label style={styles.label}>Password</label>
              <div style={styles.inputWrapper}>
                <Lock size={18} color="#9CA3AF" />
                <input
                  type="password"
                  required
                  placeholder="Create password"
                  value={formData.password}
                  onChange={handleChange('password')}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={{ ...styles.inputGroup, flex: 1 }}>
              <label style={styles.label}>Confirm Password</label>
              <div style={styles.inputWrapper}>
                <Lock size={18} color="#9CA3AF" />
                <input
                  type="password"
                  required
                  placeholder="Confirm password"
                  value={formData.confirmPassword}
                  onChange={handleChange('confirmPassword')}
                  style={styles.input}
                />
              </div>
            </div>
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting ? 'Creating Account...' : 'Create Account'}{' '}
            <ArrowRight size={18} />
          </button>
        </form>

        <p style={styles.footerText}>
          Already have an account?{' '}
          <Link to="/login" style={styles.link}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: 'var(--bg-dark)',
    color: 'var(--text-main)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '30px 20px',
  },
  card: {
    width: '100%',
    maxWidth: '520px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '20px',
    padding: '32px',
  },
  brandLogo: {
    display: 'inline-block',
    fontSize: '20px',
    fontWeight: '800',
    textDecoration: 'none',
    color: 'var(--text-main)',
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
    margin: '0 0 22px 0',
    lineHeight: '1.5',
  },
  feedbackBox: {
    padding: '12px 14px',
    borderRadius: '12px',
    fontSize: '13px',
    marginBottom: '18px',
  },
  infoBox: {
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    border: '1px solid rgba(204, 255, 0, 0.35)',
    color: 'var(--primary)',
  },
  errorBox: {
    backgroundColor: 'rgba(220, 53, 69, 0.15)',
    border: '1px solid rgba(220, 53, 69, 0.35)',
    color: '#FF6B6B',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  row: {
    display: 'flex',
    gap: '14px',
    flexWrap: 'wrap',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minWidth: '200px',
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: 'var(--text-muted)',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-dark)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '0 14px',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: 'var(--text-main)',
    padding: '12px 4px',
    fontSize: '14px',
    outline: 'none',
  },
  submitBtn: {
    marginTop: '6px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'var(--primary)',
    color: '#000000',
    border: 'none',
    borderRadius: '12px',
    padding: '14px',
    fontSize: '15px',
    fontWeight: '800',
    cursor: 'pointer',
  },
  footerText: {
    marginTop: '20px',
    textAlign: 'center',
    fontSize: '13px',
    color: 'var(--text-muted)',
  },
  link: {
    color: 'var(--primary)',
    fontWeight: '700',
    textDecoration: 'none',
  },
};