import React, { useState, useEffect } from 'react';
import './App.css';

// Check if Chrome extension APIs are available
const chromeAvailable = typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting && chrome.storage;

function App() {
  const [shopkeeperMobile, setShopkeeperMobile] = useState('');
  const [shopkeeperName, setShopkeeperName] = useState('');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authStatus, setAuthStatus] = useState({ type: '', message: '' });

  const [regShopName, setRegShopName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regStatus, setRegStatus] = useState({ type: '', message: '' });

  const [mobileNumber, setMobileNumber] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [isTeletalkPage, setIsTeletalkPage] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Check Active Tab and Load Shopkeeper Session on Mount
  useEffect(() => {
    const init = async () => {
      // 1. Load Session
      if (chromeAvailable) {
        chrome.storage.local.get(['shopkeeperMobile', 'shopkeeperName'], (res) => {
          if (res.shopkeeperMobile && res.shopkeeperName) {
            setShopkeeperMobile(res.shopkeeperMobile);
            setShopkeeperName(res.shopkeeperName);
          }
        });
      } else {
        // Mock in dev environment
        setShopkeeperMobile('01711122233');
        setShopkeeperName('Mock Hasan Telecom');
      }

      // 2. Check if current page is Teletalk
      if (chromeAvailable) {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && tab.url) {
            const isTeletalk = tab.url.includes('teletalk.com.bd') || tab.url.includes('teletalk');
            setIsTeletalkPage(isTeletalk);
          }
        } catch (err) {
          console.error('Error checking active tab:', err);
        }
      } else {
        // Mock active tab in development
        setIsTeletalkPage(true);
      }
    };

    init();
  }, []);

  const handleExtensionLogin = async (e) => {
    e.preventDefault();
    setAuthStatus({ type: '', message: '' });

    if (!loginMobile || !loginPassword) {
      setAuthStatus({ type: 'error', message: 'All fields are required.' });
      return;
    }

    setAuthStatus({ type: 'loading', message: 'Authenticating...' });

    try {
      const res = await fetch('http://localhost:5000/api/shopkeeper/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobileNo: loginMobile, password: loginPassword })
      });
      const json = await res.json();

      if (res.ok && json.status === 'success') {
        const { mobileNo, shopName } = json.data;
        if (chromeAvailable) {
          chrome.storage.local.set({ shopkeeperMobile: mobileNo, shopkeeperName: shopName }, () => {
            setShopkeeperMobile(mobileNo);
            setShopkeeperName(shopName);
          });
        } else {
          setShopkeeperMobile(mobileNo);
          setShopkeeperName(shopName);
        }
        setAuthStatus({ type: '', message: '' });
      } else {
        setAuthStatus({ type: 'error', message: json.message || 'Login failed.' });
      }
    } catch (err) {
      console.error(err);
      setAuthStatus({ type: 'error', message: 'Cannot connect to backend server.' });
    }
  };

  const handleExtensionLogout = () => {
    if (chromeAvailable) {
      chrome.storage.local.remove(['shopkeeperMobile', 'shopkeeperName'], () => {
        setShopkeeperMobile('');
        setShopkeeperName('');
      });
    } else {
      setShopkeeperMobile('');
      setShopkeeperName('');
    }
  };

  const handleExtensionRegister = async (e) => {
    e.preventDefault();
    setRegStatus({ type: '', message: '' });

    if (!regShopName || !regMobile || !regPassword) {
      setRegStatus({ type: 'error', message: 'All fields are required.' });
      return;
    }

    setRegStatus({ type: 'loading', message: 'Submitting registration...' });

    try {
      const res = await fetch('http://localhost:5000/api/shopkeeper/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopName: regShopName, mobileNo: regMobile, password: regPassword })
      });
      const json = await res.json();

      if (res.ok && json.status === 'success') {
        setRegStatus({ type: 'success', message: json.message || 'Registration successful! Waiting for approval.' });
        setRegShopName('');
        setRegMobile('');
        setRegPassword('');
      } else {
        setRegStatus({ type: 'error', message: json.message || 'Registration failed.' });
      }
    } catch (err) {
      console.error(err);
      setRegStatus({ type: 'error', message: 'Cannot connect to backend server.' });
    }
  };

  // Perform Validation and Fetch Data
  const handleSearchAndAutofill = async () => {
    setStatus({ type: '', message: '' });

    // Validate phone number format (standard Bangladeshi mobile number: 11 digits, starts with 01)
    const mobileRegex = /^01[3-9]\d{8}$/;
    if (!mobileRegex.test(mobileNumber)) {
      setStatus({ type: 'error', message: 'Please enter a valid 11-digit Bangladeshi mobile number.' });
      return;
    }

    if (chromeAvailable && !isTeletalkPage) {
      setStatus({ type: 'error', message: 'Please open a Teletalk job application page first.' });
      return;
    }

    setStatus({ type: 'loading', message: 'Connecting to API...' });

    try {
      const res = await fetch(`http://localhost:5000/api/fetch?mobileNo=${mobileNumber}&shopkeeperMobile=${shopkeeperMobile}`);
      
      if (!res.ok) {
        throw new Error('Network response was not ok');
      }

      const json = await res.json();
      
      if (json.status === 'success') {
        setStatus({ type: 'loading', message: 'Injecting data into form...' });
        
        if (chromeAvailable) {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && tab.id) {
            chrome.scripting.executeScript({
              target: { tabId: tab.id },
              func: injectedAutofill,
              args: [json.data]
            });
            setStatus({ type: 'success', message: 'Autofill applied successfully!' });
          } else {
            setStatus({ type: 'error', message: 'Failed to access active browser tab.' });
          }
        } else {
          // Dev mockup success
          console.log('Mock Injecting Data:', json.data);
          setStatus({ type: 'success', message: 'Autofill simulated successfully (Dev Mode)!' });
        }
      } else {
        setStatus({ type: 'error', message: json.message || 'No job profile found for this mobile number.' });
      }
    } catch (error) {
      console.error('Fetch error:', error);
      setStatus({ type: 'error', message: 'Failed to connect to the profile database.' });
    }
  };

  // Self-contained injection function
  function injectedAutofill(data) {
    function setVal(id, val) {
      const el = document.getElementById(id);
      if (!el) return;

      // Dropdown selector handling
      if (el.tagName === 'SELECT') {
        if (!val) return;
        
        let cVal = String(val).replace(/[\.\s]/g, '').toLowerCase(); 
        
        // Quota & Department status smart matches
        if (id === 'quota' || id === 'dep_status') {
          const negatives = ['none', 'nonquota', 'notapplicable', 'na', 'no', 'notapplycable'];
          if (negatives.includes(cVal)) {
            for (let i = 0; i < el.options.length; i++) {
              const oTxt = el.options[i].text.replace(/[\.\s]/g, '').toLowerCase();
              const oVal = el.options[i].value.replace(/[\.\s]/g, '').toLowerCase();
              if (negatives.includes(oTxt) || negatives.includes(oVal)) {
                cVal = oTxt; 
                break;
              }
            }
          }
        }

        let matchIndex = -1;
        // 1. Exact Match
        for (let i = 0; i < el.options.length; i++) {
          const oTxt = el.options[i].text.replace(/[\.\s]/g, '').toLowerCase();
          const oVal = el.options[i].value.replace(/[\.\s]/g, '').toLowerCase();
          if (oVal === cVal || oTxt === cVal) { matchIndex = i; break; }
        }
        // 2. Starts With Match
        if (matchIndex === -1) {
          for (let i = 0; i < el.options.length; i++) {
            const oTxt = el.options[i].text.replace(/[\.\s]/g, '').toLowerCase();
            if (oTxt.startsWith(cVal)) { matchIndex = i; break; }
          }
        }
        // 3. Includes Match (excluding institutes to avoid false positives)
        if (matchIndex === -1 && !id.includes('institute') && !id.includes('university')) {
          for (let i = 0; i < el.options.length; i++) {
            const oTxt = el.options[i].text.replace(/[\.\s]/g, '').toLowerCase();
            if (oTxt.includes(cVal)) { matchIndex = i; break; }
          }
        }
        // 4. Yes/No Fallbacks
        if (matchIndex === -1) {
          if (cVal === 'yes') el.value = '1';
          else if (cVal === 'no') el.value = '0';
        } else {
          el.selectedIndex = matchIndex;
        }
      } 
      // Checkbox / Radio
      else if (el.type === 'checkbox' || el.type === 'radio') {
        if (String(val).toLowerCase() === 'yes' || val === '1' || val === true) {
          if (!el.checked) el.click();
        }
      } 
      // General Input Text
      else {
        el.value = val || '';
      }

      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // 1. Basic Info
    setVal('name', data.name); setVal('name_bn', data.name_bn);
    setVal('father', data.father); setVal('father_bn', data.father_bn);
    setVal('mother', data.mother); setVal('mother_bn', data.mother_bn);
    setVal('religion', data.religion);
    setVal('gender', data.gender);
    setVal('marital_status', data.marital_status);
    setVal('spouse_name', data.spouse_name);
    setVal('mobile', data.mobile); setVal('confirm_mobile', data.mobile);
    setVal('email', data.email);
    setVal('quota', data.quota); 
    setVal('dep_status', data.dep_status);

    // 2. Identity Docs
    setVal('national_id', data.nid); setVal('nid', data.nid); setVal('nid_no', data.nid_no);
    setVal('birth_registration', data.breg); setVal('breg', data.breg); setVal('breg_no', data.breg_no);
    setVal('passport_id', data.passport); setVal('passport', data.passport); setVal('passport_no', data.passport_no);

    // 3. Birth Date Parsing
    if (data.dob) {
      const d = new Date(data.dob);
      if (!isNaN(d)) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        setVal('dob_day', day); setVal('dob_month', month); setVal('dob_year', year);
        setVal('menu_day', day); setVal('menu_month', month); setVal('menu_year', year);
        setVal('dob', data.dob); 
      }
    }

    // 4. Address fields (Present)
    setVal('present_careof', data.present_careof);
    setVal('present_village', data.present_village);
    setVal('present_district', data.present_district);
    setVal('present_post', data.present_post);
    setVal('present_postcode', data.present_postcode);
    setTimeout(() => setVal('present_upazila', data.present_upazila), 850);

    // 5. Address fields (Permanent)
    const permCheck = document.getElementById('same_as_present');
    if (permCheck && permCheck.checked) {
      permCheck.click(); 
    }
    
    setVal('permanent_careof', data.permanent_careof);
    setVal('permanent_village', data.permanent_village);
    setVal('permanent_district', data.permanent_district);
    setVal('permanent_post', data.permanent_post);
    setVal('permanent_postcode', data.permanent_postcode);
    setTimeout(() => setVal('permanent_upazila', data.permanent_upazila), 850);

    // 6. Educational Credentials
    if (data.ssc_roll) {
      const chk = document.getElementById('if_applicable_ssc');
      if (chk && !chk.checked) chk.click();
      setVal('ssc_exam', data.ssc_exam); setVal('ssc_board', data.ssc_board);
      setVal('ssc_roll', data.ssc_roll); setVal('ssc_year', data.ssc_year);
      setVal('ssc_group', data.ssc_group); setVal('ssc_result_type', data.ssc_result_type);
      setTimeout(() => setVal('ssc_result', data.ssc_result), 500);
    }
    if (data.hsc_roll) {
      const chk = document.getElementById('if_applicable_hsc');
      if (chk && !chk.checked) chk.click();
      setVal('hsc_exam', data.hsc_exam); setVal('hsc_board', data.hsc_board);
      setVal('hsc_roll', data.hsc_roll); setVal('hsc_year', data.hsc_year);
      setVal('hsc_group', data.hsc_group); setVal('hsc_result_type', data.hsc_result_type);
      setTimeout(() => setVal('hsc_result', data.hsc_result), 500);
    }
    if (data.gra_exam) {
      const chk = document.getElementById('if_applicable_gra');
      if (chk && !chk.checked) chk.click();
      setVal('gra_exam', data.gra_exam); setVal('gra_subject', data.gra_subject);
      setVal('gra_institute', data.gra_institute); setVal('gra_year', data.gra_year);
      setVal('gra_duration', data.gra_duration); setVal('gra_result_type', data.gra_result_type);
      setTimeout(() => setVal('gra_result', data.gra_result), 500);
    }

    // 7. Masters Level
    if (data.mas_exam) {
      const chk = document.getElementById('if_applicable_mas');
      if (chk && !chk.checked) chk.click();
      setVal('mas_exam', data.mas_exam); 
      setVal('mas_subject', data.mas_subject);
      setVal('mas_institute', data.mas_institute); 
      setVal('mas_year', data.mas_year);
      setVal('mas_duration', data.mas_duration); 
      setVal('mas_result_type', data.mas_result_type);
      setTimeout(() => setVal('mas_result', data.mas_result), 500);
    }

    alert('TapFill: Form Autofilled Successfully!');
  }

  return (
    <div className="tapfill-container">
      {/* Header */}
      <header className="tapfill-header">
        <div className="tapfill-logo-area">
          <div className="tapfill-logo-glow"></div>
          <span className="tapfill-logo-icon">🚀</span>
          <h1>TapFill</h1>
        </div>
        {shopkeeperMobile && (
          <div className="shopkeeper-header-badge" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
            <span className="shopkeeper-name-label" style={{ fontSize: '10px', fontWeight: '800', color: '#10b981' }}>{shopkeeperName}</span>
            <button className="btn-logout-link" onClick={handleExtensionLogout} style={{ background: 'none', border: 'none', padding: '0', fontSize: '9px', fontWeight: 'bold', color: '#ef4444', cursor: 'pointer', textDecoration: 'underline' }}>Logout</button>
          </div>
        )}
      </header>

      {!shopkeeperMobile ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <form className="tapfill-card login-card" onSubmit={handleExtensionLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ margin: '0', fontSize: '14px', fontWeight: '800', color: '#1e293b' }}>Shopkeeper Login</h3>
            <p className="login-desc" style={{ margin: '0', fontSize: '11px', color: '#64748b' }}>আপনার নিবন্ধিত মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন।</p>
            
            <div className="input-group">
              <label htmlFor="login-mobile-input" style={{ fontSize: '10px', fontWeight: 'bold', color: '#475569' }}>Mobile Number</label>
              <div className="input-with-icon">
                <span className="input-icon">📞</span>
                <input
                  id="login-mobile-input"
                  type="text"
                  placeholder="e.g. 01712345678"
                  value={loginMobile}
                  onChange={(e) => setLoginMobile(e.target.value)}
                  disabled={authStatus.type === 'loading'}
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="login-password-input" style={{ fontSize: '10px', fontWeight: 'bold', color: '#475569' }}>Password</label>
              <div className="input-with-icon">
                <span className="input-icon">🔒</span>
                <input
                  id="login-password-input"
                  type="password"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  disabled={authStatus.type === 'loading'}
                />
              </div>
            </div>

            {authStatus.message && (
              <div className={`status-box status-${authStatus.type}`}>
                {authStatus.type === 'loading' && <span className="spinner"></span>}
                <span className="status-text">{authStatus.message}</span>
              </div>
            )}

            <button 
              type="submit" 
              className={`btn-action ${authStatus.type === 'loading' ? 'btn-loading' : ''}`}
              disabled={authStatus.type === 'loading'}
            >
              {authStatus.type === 'loading' ? 'Logging in...' : 'Log In'}
            </button>
          </form>

          <hr style={{ margin: '0', border: 'none', borderTop: '1px solid #e2e8f0' }} />

          <form className="tapfill-card register-card" onSubmit={handleExtensionRegister} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ margin: '0', fontSize: '14px', fontWeight: '800', color: '#1e293b' }}>Register New Shop</h3>
            <p className="login-desc" style={{ margin: '0', fontSize: '11px', color: '#10b981', fontWeight: '600' }}>নিবন্ধন করুন। এডমিন অনুমোদন দিলে লগইন করতে পারবেন।</p>
            
            <div className="input-group">
              <label htmlFor="reg-shop-input" style={{ fontSize: '10px', fontWeight: 'bold', color: '#475569' }}>Shop Name</label>
              <div className="input-with-icon">
                <span className="input-icon">🏪</span>
                <input
                  id="reg-shop-input"
                  type="text"
                  placeholder="e.g. Hasan Telecom"
                  value={regShopName}
                  onChange={(e) => setRegShopName(e.target.value)}
                  disabled={regStatus.type === 'loading'}
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="reg-mobile-input" style={{ fontSize: '10px', fontWeight: 'bold', color: '#475569' }}>Mobile Number (Primary)</label>
              <div className="input-with-icon">
                <span className="input-icon">📞</span>
                <input
                  id="reg-mobile-input"
                  type="text"
                  placeholder="e.g. 01712345678"
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value)}
                  disabled={regStatus.type === 'loading'}
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="reg-password-input" style={{ fontSize: '10px', fontWeight: 'bold', color: '#475569' }}>Set Password</label>
              <div className="input-with-icon">
                <span className="input-icon">🔒</span>
                <input
                  id="reg-password-input"
                  type="password"
                  placeholder="••••••••"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  disabled={regStatus.type === 'loading'}
                />
              </div>
            </div>

            {regStatus.message && (
              <div className={`status-box status-${regStatus.type}`}>
                {regStatus.type === 'loading' && <span className="spinner"></span>}
                <span className="status-text">{regStatus.message}</span>
              </div>
            )}

            <button 
              type="submit" 
              className={`btn-action ${regStatus.type === 'loading' ? 'btn-loading' : ''}`}
              disabled={regStatus.type === 'loading'}
            >
              {regStatus.type === 'loading' ? 'Submitting...' : 'Register'}
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* Connection Status Card */}
          <div className="tapfill-card device-card">
            <div className="card-header">
              <h3>Connection Status</h3>
              <span className={`status-badge ${isTeletalkPage ? 'status-active' : 'status-inactive'}`}>
                {isTeletalkPage ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            
            <p className="device-desc">
              {isTeletalkPage 
                ? 'Extension is ready to fill the form on this Teletalk page.' 
                : 'Please navigate to a Teletalk job application page to begin.'}
            </p>
          </div>

          {/* Autofill Operations Card */}
          <div className="tapfill-card autofill-card">
            <h3>Autofill Hub</h3>
            
            <div className="input-group">
              <label htmlFor="mobile-input">Profile Mobile Number</label>
              <div className="input-with-icon">
                <span className="input-icon">📞</span>
                <input
                  id="mobile-input"
                  type="text"
                  placeholder="e.g. 01712345678"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  disabled={status.type === 'loading'}
                />
              </div>
            </div>

            {status.message && (
              <div className={`status-box status-${status.type}`}>
                {status.type === 'loading' && <span className="spinner"></span>}
                <span className="status-text">{status.message}</span>
              </div>
            )}

            <button 
              className={`btn-action ${status.type === 'loading' ? 'btn-loading' : ''}`}
              onClick={handleSearchAndAutofill}
              disabled={status.type === 'loading'}
            >
              {status.type === 'loading' ? 'Processing...' : 'Search & Autofill'}
            </button>

            {/* Warning Callout */}
            <div className="alert-callout">
              <span className="callout-icon">⚠️</span>
              <p className="callout-text">
                Double check all fields before submitting. TapFill facilitates quick inputs, but accuracy remains your responsibility.
              </p>
            </div>
          </div>
        </>
      )}

      {/* Accordion Guide */}
      <div className="tapfill-guide">
        <button 
          className={`guide-toggle ${showGuide ? 'active' : ''}`} 
          onClick={() => setShowGuide(!showGuide)}
        >
          <span>💡 Quick Guide</span>
          <span>{showGuide ? '▲' : '▼'}</span>
        </button>
        
        {showGuide && (
          <div className="guide-content">
            <ol>
              <li>Open a Teletalk job application form page.</li>
              <li>Ensure your profiles are uploaded via your console.</li>
              <li>Input your phone number and press <strong>Search & Autofill</strong>.</li>
              <li>Double-check fields, answer any captchas, and submit!</li>
            </ol>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="tapfill-footer">
        <p>TapFill &copy; {new Date().getFullYear()}</p>
        <span className="dot">•</span>
        <p>Supports all Teletalk job circles</p>
      </footer>
    </div>
  );
}

export default App;
