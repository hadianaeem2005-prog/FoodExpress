import { useState } from 'react';
import { Mail, ShieldCheck, ArrowRight, RotateCw } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getHomeRouteForRole, useAuth } from '../../../context/authStore';
import { validateEmail } from '../../../utils/authValidation';
import '../../../index.css';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyEmail, resendCode } = useAuth();

  const [email, setEmail] = useState(location.state?.email || '');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState(() =>
    location.state?.email
      ? {
          type: 'success',
          text: `We sent a 6-digit verification code to ${location.state.email}. It expires in 10 minutes.`,
        }
      : null
  );

  const handleVerify = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setFeedback({ type: 'error', text: emailErr });
      return;
    }

    if (!/^\d{6}$/.test(code.trim())) {
      setFeedback({ type: 'error', text: 'Please enter the 6-digit verification code.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyEmail({ email, code });
      const actualRole = res?.user?.role || 'customer';
      navigate(getHomeRouteForRole(actualRole), { replace: true });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Verification failed. Check your code and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setFeedback(null);
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFeedback({ type: 'error', text: emailErr });
      return;
    }

    setResending(true);
    try {
      const res = await resendCode({ email, purpose: 'email_verify' });
      setFeedback({
        type: 'success',
        text: res?.message || 'A new 6-digit code has been sent to your email.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not resend code. Please try again.',
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.brandLogo}>
          Food <span style={{ color: 'var(--primary)' }}>Express</span>
        </div>

        <h1 style={styles.title}>
          Verify Your <span style={{ color: 'var(--primary)' }}>Email</span>
        </h1>
        <p style={styles.subtitle}>
          Enter the 6-digit code sent to your Gmail/email address (valid for 10 minutes)
        </p>

        {feedback && (
          <div
            style={{
              ...styles.banner,
              ...(feedback.type === 'error' ? styles.errorBanner : styles.successBanner),
            }}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleVerify} style={styles.form}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Email Address</label>
            <div style={styles.inputWrapper}>
              <Mail size={16} color="#9CA3AF" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>6-Digit Verification Code</label>
            <div style={styles.inputWrapper}>
              <ShieldCheck size={16} color="#9CA3AF" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ ...styles.input, letterSpacing: '4px', fontWeight: '700' }}
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting ? 'Verifying...' : 'Verify & Continue'} <ArrowRight size={17} />
          </button>

          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            style={styles.secondaryBtn}
          >
            <RotateCw size={15} /> {resending ? 'Sending...' : 'Resend 6-Digit Code'}
          </button>
        </form>

        <p style={styles.footerText}>
          Already verified?{' '}
          <Link to="/login" style={styles.link}>
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: 'calc(100vh - 60px)', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '30px 20px' },
  card: { width: '100%', maxWidth: '480px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '20px', padding: '32px' },
  brandLogo: { display: 'inline-block', fontSize: '20px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '12px' },
  title: { fontSize: '26px', fontWeight: '800', margin: '0 0 6px 0' },
  subtitle: { fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 20px 0', lineHeight: '1.5' },
  banner: { padding: '12px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '18px', border: '1px solid' },
  errorBanner: { backgroundColor: 'rgba(255, 107, 107, 0.12)', borderColor: 'rgba(255, 107, 107, 0.4)', color: '#FF8585' },
  successBanner: { backgroundColor: 'rgba(204, 255, 0, 0.12)', borderColor: 'rgba(204, 255, 0, 0.4)', color: 'var(--primary)' },
  form: { display: 'flex', flexDirection: 'column', gap: '14px' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)' },
  inputWrapper: { display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: 'var(--bg-dark)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0 12px' },
  input: { flex: 1, background: 'transparent', border: 'none', color: 'var(--text-main)', padding: '11px 0', fontSize: '14px', outline: 'none' },
  submitBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: 'var(--primary)', color: '#000', border: 'none', borderRadius: '12px', padding: '13px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', marginTop: '4px' },
  secondaryBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: 'var(--bg-dark)', color: 'var(--text-main)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '11px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' },
  footerText: { marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' },
  link: { color: 'var(--primary)', textDecoration: 'none', fontWeight: '700' },
};
