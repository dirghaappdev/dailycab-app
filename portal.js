/**
 * DailyCab Unified Web Portal — Interactive Application Controller (Light Blue, White & Green Theme)
 * Handles unified auth (no role dropdown), Passenger, Admin, Vendor, Helper workflows,
 * dynamic backend rules, payment gateway simulation, analytics, and settings.
 */

(function (window, document) {
  'use strict';

  const Store = window.DailyCabStore;
  let state = Store.loadState();
  let activeTab = '';
  let passengerSearchFilter = {
    date: '',
    source: '',
    destination: ''
  };
  let adminRequestFilter = 'all';
  let activeModalContext = null;
  let isForceUpdateBlocked = false;
  let softUpdateDismissedThisSession = false;

  // Helpers
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMaharashtraCityOptions(selectedCity = '', placeholderLabel = 'Select city (Maharashtra)') {
    const groups = Array.isArray(Store.MAHARASHTRA_CITIES) ? Store.MAHARASHTRA_CITIES : [];
    const target = String(selectedCity || '').trim();
    const allKnown = groups.flatMap(g => g.cities);
    const matchedKnown = allKnown.find(c => c.toLowerCase() === target.toLowerCase()) || '';
    const effectiveSelected = matchedKnown || target;
    let html = placeholderLabel
      ? `<option value="" ${!effectiveSelected ? 'selected' : ''}>${escapeHtml(placeholderLabel)}</option>`
      : '';
    if (effectiveSelected && !matchedKnown) {
      html += `<option value="${escapeHtml(effectiveSelected)}" selected>${escapeHtml(effectiveSelected)}</option>`;
    }
    html += groups.map(group => `
      <optgroup label="${escapeHtml(group.tier)}">
        ${group.cities.map(city => `
          <option value="${escapeHtml(city)}" ${effectiveSelected === city ? 'selected' : ''}>${escapeHtml(city)}</option>
        `).join('')}
      </optgroup>
    `).join('');
    return html;
  }

  function hydrateCitySelect(selectEl, selectedCity = '', placeholderLabel = 'Select city (Maharashtra)') {
    if (!selectEl) return;
    selectEl.innerHTML = renderMaharashtraCityOptions(selectedCity, placeholderLabel);
  }

  function getCurrentUser() {
    if (!state.currentUserId) return null;
    return state.users.find(u => u.id === state.currentUserId) || null;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const colors = {
      success: 'bg-white border-blue-300 text-brand-blueDeep',
      info: 'bg-blue-50 border-blue-300 text-brand-blueDeep',
      warning: 'bg-emerald-50 border-emerald-400 text-lime-900',
      error: 'bg-rose-50 border-rose-300 text-rose-800'
    };
    const icons = {
      success: 'fa-circle-check text-brand-blue',
      info: 'fa-circle-info text-blue-600',
      warning: 'fa-triangle-exclamation text-emerald-500',
      error: 'fa-circle-xmark text-rose-600'
    };

    const el = document.createElement('div');
    el.className = `pointer-events-auto p-3.5 rounded-2xl border-2 shadow-xl flex items-start gap-3 text-xs font-semibold transition-all duration-300 ${colors[type] || colors.info}`;
    el.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info} text-base mt-0.5 shrink-0"></i>
      <span class="flex-1 leading-relaxed">${escapeHtml(message)}</span>
    `;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 300);
    }, 3600);
  }

  function saveAndRender() {
    Store.saveState(state);
    renderApp();
  }

  // =========================================================
  // 1. UNIFIED MOBILE-FIRST AUTH (Mobile -> Proceed -> PIN or OTP Sign-Up)
  // =========================================================
  let authActivePhone = '';
  let regPhoneVerification = { phone: '', token: '' };
  let forgotPhoneVerification = { phone: '', token: '' };
  let otpCooldownInterval = null;
  let forgotCooldownInterval = null;

  function showAuthError(message) {
    const errEl = document.getElementById('auth-error');
    if (!errEl) return;
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function setAuthMode(mode, phone = '') {
    const phoneStep = document.getElementById('auth-step-phone');
    const loginForm = document.getElementById('login-form');
    const otpStep = document.getElementById('auth-step-otp');
    const signupForm = document.getElementById('reg-step-2-form');
    const forgotOtpStep = document.getElementById('auth-step-forgot-otp');
    const forgotResetForm = document.getElementById('forgot-reset-form');

    if (phoneStep) phoneStep.classList.toggle('hidden', mode !== 'phone');
    if (loginForm) loginForm.classList.toggle('hidden', mode !== 'pin');
    if (otpStep) otpStep.classList.toggle('hidden', mode !== 'otp');
    if (signupForm) signupForm.classList.toggle('hidden', mode !== 'signup');
    if (forgotOtpStep) forgotOtpStep.classList.toggle('hidden', mode !== 'forgot-otp');
    if (forgotResetForm) forgotResetForm.classList.toggle('hidden', mode !== 'forgot-reset');
    showAuthError('');

    if (phone) {
      authActivePhone = normalizePhone(phone);
      const authPhoneInput = document.getElementById('auth-phone');
      if (authPhoneInput) authPhoneInput.value = authActivePhone;
    }

    if (mode === 'phone') {
      setTimeout(() => document.getElementById('auth-phone')?.focus(), 40);
    } else if (mode === 'pin') {
      const disp = document.getElementById('login-phone-display');
      if (disp) disp.textContent = authActivePhone;
      const ident = document.getElementById('login-identifier');
      if (ident) ident.value = authActivePhone;
      if (loginForm) hydratePinOtpFields(loginForm);
      setPinOtpValue('login-password', '');
      setTimeout(() => focusIncompletePinOtp('login-password'), 40);
    } else if (mode === 'otp') {
      const disp = document.getElementById('otp-phone-display');
      if (disp) disp.textContent = authActivePhone;
      setTimeout(() => document.getElementById('reg-send-otp-btn')?.focus(), 40);
    } else if (mode === 'signup') {
      const disp = document.getElementById('reg-verified-phone-display');
      if (disp) disp.textContent = regPhoneVerification.phone || authActivePhone;
      if (typeof detectAndroidDeviceAccount === 'function') detectAndroidDeviceAccount();
      if (signupForm) hydratePinOtpFields(signupForm);
      setTimeout(() => document.getElementById('reg-name')?.focus(), 50);
    } else if (mode === 'forgot-otp') {
      const disp = document.getElementById('forgot-otp-phone-display');
      if (disp) disp.textContent = authActivePhone;
      setTimeout(() => document.getElementById('forgot-send-otp-btn')?.focus(), 40);
    } else if (mode === 'forgot-reset') {
      const disp = document.getElementById('forgot-verified-phone-display');
      if (disp) disp.textContent = forgotPhoneVerification.phone || authActivePhone;
      if (forgotResetForm) hydratePinOtpFields(forgotResetForm);
      setPinOtpValue('forgot-new-pin', '');
      setPinOtpValue('forgot-confirm-pin', '');
      setTimeout(() => focusIncompletePinOtp('forgot-new-pin'), 50);
    }
  }

  window.switchAuthTab = function (tab) {
    if (tab === 'register') {
      if (regPhoneVerification.token && regPhoneVerification.phone) {
        setAuthMode('signup', regPhoneVerification.phone);
      } else {
        setAuthMode('phone');
      }
      return;
    }
    setAuthMode(authActivePhone ? 'pin' : 'phone', authActivePhone);
  };

  window.toggleRegExtraFields = function () {
    const selected = document.querySelector('input[name="reg-role"]:checked');
    const role = selected ? selected.value : 'passenger';
    const vendorFields = document.getElementById('reg-vendor-fields');
    const helperFields = document.getElementById('reg-helper-fields');

    vendorFields.classList.toggle('hidden', role !== 'vendor');
    helperFields.classList.toggle('hidden', role !== 'helper');
  };

  const MAX_PIN_ATTEMPTS = 5;
  const PIN_LOCKOUT_MS = 15 * 60 * 1000;

  function hydratePinOtpFields(root = document) {
    const containers = root.querySelectorAll('[data-otp-pin]');
    containers.forEach(container => {
      if (container.dataset.otpReady === '1') return;
      container.dataset.otpReady = '1';

      const targetId = container.getAttribute('data-otp-pin');
      const compact = container.getAttribute('data-otp-size') === 'compact';
      const initialVal = (container.getAttribute('data-otp-default') || '').replace(/\D/g, '').slice(0, 6);

      const hidden = document.createElement('input');
      hidden.type = 'hidden';
      hidden.id = targetId;
      hidden.value = initialVal;

      const row = document.createElement('div');
      row.className = compact
        ? 'flex items-center gap-1 sm:gap-1.5 flex-nowrap w-full max-w-xs'
        : 'flex items-center gap-1.5 sm:gap-2 flex-nowrap w-full max-w-sm';

      const boxes = [];
      let masked = true;

      const syncHidden = () => {
        const val = boxes.map(b => b.value).join('');
        hidden.value = val;
        boxes.forEach(b => {
          if (b.value) {
            b.classList.add('border-brand-blue', 'bg-blue-50/70');
          } else {
            b.classList.remove('border-brand-blue', 'bg-blue-50/70');
          }
        });
      };

      const applyDigits = (digits, startIdx = 0) => {
        const clean = String(digits || '').replace(/\D/g, '');
        if (!clean && startIdx === 0) {
          boxes.forEach(b => { b.value = ''; });
          syncHidden();
          return;
        }
        for (let i = 0; i < clean.length && startIdx + i < 6; i++) {
          boxes[startIdx + i].value = clean[i];
        }
        syncHidden();
      };

      for (let i = 0; i < 6; i++) {
        const box = document.createElement('input');
        box.type = 'password';
        box.inputMode = 'numeric';
        box.maxLength = 1;
        box.autocomplete = 'one-time-code';
        box.setAttribute('aria-label', `PIN digit ${i + 1} of 6`);
        box.value = initialVal[i] || '';
        box.className = compact
          ? 'flex-1 min-w-0 max-w-[38px] h-10 rounded-xl bg-slate-50 border-2 border-blue-200 focus:border-brand-blue focus:bg-white text-center font-mono text-sm font-bold text-brand-blueDeep outline-none transition'
          : 'flex-1 min-w-0 max-w-[44px] h-11 sm:h-12 rounded-xl bg-slate-50 border-2 border-blue-200 focus:border-brand-blue focus:bg-white text-center font-mono text-lg font-bold text-brand-blueDeep outline-none transition';

        box.addEventListener('focus', () => box.select());

        box.addEventListener('input', () => {
          const digits = box.value.replace(/\D/g, '');
          if (digits.length > 1) {
            applyDigits(digits, i);
            const nextIdx = Math.min(5, i + digits.length - 1);
            boxes[nextIdx].focus();
            return;
          }
          box.value = digits;
          syncHidden();
          if (digits && i < 5) {
            boxes[i + 1].focus();
          }
        });

        box.addEventListener('keydown', ev => {
          if (ev.key === 'Backspace') {
            if (box.value) {
              box.value = '';
              syncHidden();
            } else if (i > 0) {
              boxes[i - 1].value = '';
              syncHidden();
              boxes[i - 1].focus();
            }
            ev.preventDefault();
          } else if (ev.key === 'ArrowLeft' && i > 0) {
            boxes[i - 1].focus();
            ev.preventDefault();
          } else if (ev.key === 'ArrowRight' && i < 5) {
            boxes[i + 1].focus();
            ev.preventDefault();
          }
        });

        box.addEventListener('paste', ev => {
          const text = (ev.clipboardData || window.clipboardData).getData('text') || '';
          const digits = text.replace(/\D/g, '').slice(0, 6);
          if (!digits) return;
          ev.preventDefault();
          const start = digits.length === 6 ? 0 : i;
          applyDigits(digits, start);
          const focusIdx = Math.min(5, start + digits.length - 1);
          boxes[focusIdx].focus();
        });

        boxes.push(box);
        row.appendChild(box);
      }

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.title = 'Show / Hide PIN';
      toggleBtn.setAttribute('aria-label', 'Show or hide 6-digit PIN');
      toggleBtn.className = compact
        ? 'w-9 h-10 rounded-xl bg-blue-50 border border-blue-200 text-brand-blueDeep hover:bg-blue-100 flex items-center justify-center text-xs transition shrink-0'
        : 'w-10 sm:w-11 h-11 sm:h-12 rounded-xl bg-blue-50 border border-blue-200 text-brand-blueDeep hover:bg-blue-100 flex items-center justify-center text-sm transition shrink-0';
      toggleBtn.innerHTML = '<i class="fa-regular fa-eye"></i>';
      toggleBtn.addEventListener('click', () => {
        masked = !masked;
        boxes.forEach(b => { b.type = masked ? 'password' : 'text'; });
        toggleBtn.innerHTML = masked ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
      });
      row.appendChild(toggleBtn);

      container._setPinValue = val => {
        const clean = String(val || '').replace(/\D/g, '').slice(0, 6);
        boxes.forEach((b, idx) => { b.value = clean[idx] || ''; });
        syncHidden();
      };
      container._focusFirstEmpty = () => {
        const empty = boxes.find(b => !b.value) || boxes[0];
        if (empty) empty.focus();
      };

      syncHidden();
      container.innerHTML = '';
      container.appendChild(hidden);
      container.appendChild(row);
    });
  }

  function setPinOtpValue(targetId, pin) {
    const container = document.querySelector(`[data-otp-pin="${targetId}"]`);
    if (container && typeof container._setPinValue === 'function') {
      container._setPinValue(pin);
      return;
    }
    const el = document.getElementById(targetId);
    if (el) el.value = String(pin || '').replace(/\D/g, '').slice(0, 6);
  }

  function focusIncompletePinOtp(targetId) {
    const container = document.querySelector(`[data-otp-pin="${targetId}"]`);
    if (container && typeof container._focusFirstEmpty === 'function') {
      container._focusFirstEmpty();
    }
  }

  window.fillDemoLogin = function (phoneOrEmail, pin = '123456') {
    const cleanPhone = normalizePhone(phoneOrEmail);
    setAuthMode('pin', cleanPhone);
    setPinOtpValue('login-password', pin);
    showAuthError('');
  };

  function normalizePhone(val) {
    const digits = String(val || '').replace(/\D/g, '');
    if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
  }

  function resetRegOtpState(keepPanel = false) {
    regPhoneVerification = { phone: '', token: '' };
    if (!keepPanel) {
      document.getElementById('reg-otp-panel')?.classList.add('hidden');
      setPinOtpValue('reg-mobile-otp', '');
    }
    const sendBtn = document.getElementById('reg-send-otp-btn');
    if (sendBtn && !otpCooldownInterval) {
      sendBtn.disabled = false;
      sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Generate OTP</span>';
      sendBtn.className = 'w-full py-3 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2';
    }
  }

  function resetForgotOtpState(keepPanel = false) {
    forgotPhoneVerification = { phone: '', token: '' };
    if (!keepPanel) {
      document.getElementById('forgot-otp-panel')?.classList.add('hidden');
      setPinOtpValue('forgot-mobile-otp', '');
    }
    const sendBtn = document.getElementById('forgot-send-otp-btn');
    if (sendBtn && !forgotCooldownInterval) {
      sendBtn.disabled = false;
      sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Generate Reset OTP</span>';
      sendBtn.className = 'w-full py-3 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2';
    }
  }

  window.resetAuthToPhone = function () {
    if (otpCooldownInterval) {
      clearInterval(otpCooldownInterval);
      otpCooldownInterval = null;
    }
    if (forgotCooldownInterval) {
      clearInterval(forgotCooldownInterval);
      forgotCooldownInterval = null;
    }
    resetRegOtpState(false);
    resetForgotOtpState(false);
    setPinOtpValue('login-password', '');
    setPinOtpValue('reg-password', '');
    setPinOtpValue('forgot-new-pin', '');
    setPinOtpValue('forgot-confirm-pin', '');
    setAuthMode('phone');
  };

  window.handleAuthPhoneInput = function (inputEl) {
    const clean = String(inputEl.value || '').replace(/[^0-9]/g, '').slice(0, 10);
    inputEl.value = clean;
    if (authActivePhone && authActivePhone !== clean) {
      if (otpCooldownInterval) {
        clearInterval(otpCooldownInterval);
        otpCooldownInterval = null;
      }
      if (forgotCooldownInterval) {
        clearInterval(forgotCooldownInterval);
        forgotCooldownInterval = null;
      }
      resetRegOtpState(false);
      resetForgotOtpState(false);
    }
    showAuthError('');
  };

  window.handlePhoneProceed = async function (e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const phoneInput = document.getElementById('auth-phone');
    const phone = normalizePhone(phoneInput?.value || '');
    if (phoneInput) phoneInput.value = phone;
    const proceedBtn = document.getElementById('auth-proceed-btn');

    if (!/^\d{10}$/.test(phone)) {
      showAuthError('Please enter a valid 10-digit mobile number.');
      phoneInput?.focus();
      return;
    }

    showAuthError('');
    if (proceedBtn) {
      proceedBtn.disabled = true;
      proceedBtn.innerHTML = '<span>Checking...</span>';
    }
    const res = await Store.checkPhoneStatus(phone);
    if (proceedBtn) {
      proceedBtn.disabled = false;
      proceedBtn.innerHTML = '<span>Proceed</span><i class="fa-solid fa-arrow-right text-emerald-100"></i>';
    }

    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Could not verify mobile number status. Please try again.');
      return;
    }

    authActivePhone = res.phone || phone;
    resetRegOtpState(false);
    if (res.exists) {
      setAuthMode('pin', authActivePhone);
    } else {
      setAuthMode('otp', authActivePhone);
    }
  };

  window.handleSendMobileOtp = async function () {
    const phone = normalizePhone(authActivePhone || document.getElementById('auth-phone')?.value || '');
    const sendBtn = document.getElementById('reg-send-otp-btn');
    const hintEl = document.getElementById('reg-otp-hint');
    const panelEl = document.getElementById('reg-otp-panel');

    if (!/^\d{10}$/.test(phone)) {
      setAuthMode('phone');
      showAuthError('Enter a valid 10-digit mobile number before generating OTP.');
      return;
    }

    showAuthError('');
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.innerHTML = '<span>Generating OTP...</span>';
    }

    const res = await Store.requestMobileOtp(phone);
    if (!res || !res.ok) {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Generate OTP</span>';
      }
      showAuthError((res && res.error) || 'Could not generate OTP.');
      return;
    }

    regPhoneVerification = { phone, token: '' };
    if (panelEl) {
      panelEl.classList.remove('hidden');
      hydratePinOtpFields(panelEl);
      setPinOtpValue('reg-mobile-otp', '');
      focusIncompletePinOtp('reg-mobile-otp');
    }
    if (hintEl) {
      if (res.test_otp) {
        hintEl.textContent = `Test OTP: ${res.test_otp}`;
        hintEl.className = 'text-xs font-black px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300';
      } else {
        hintEl.textContent = `OTP sent to +91 ${phone}`;
        hintEl.className = 'text-[11px] font-semibold text-brand-blue';
      }
    }
    showToast(
      res.test_otp
        ? `Verification OTP for ${phone}: ${res.test_otp} (Test Mode)`
        : `6-digit OTP sent to +91 ${phone}`,
      'info'
    );

    if (otpCooldownInterval) clearInterval(otpCooldownInterval);
    let secs = 30;
    if (sendBtn) sendBtn.textContent = `Resend OTP (${secs}s)`;
    otpCooldownInterval = setInterval(() => {
      secs -= 1;
      if (!sendBtn) return;
      if (secs <= 0) {
        clearInterval(otpCooldownInterval);
        otpCooldownInterval = null;
        if (!regPhoneVerification.token) {
          sendBtn.disabled = false;
          sendBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i><span>Resend OTP</span>';
        }
      } else if (!regPhoneVerification.token) {
        sendBtn.textContent = `Resend OTP (${secs}s)`;
      }
    }, 1000);
  };

  window.handleVerifyMobileOtp = async function () {
    const phone = normalizePhone(authActivePhone || document.getElementById('auth-phone')?.value || '');
    const otp = (document.getElementById('reg-mobile-otp')?.value || '').trim();
    const verifyBtn = document.getElementById('reg-verify-otp-btn');

    if (!/^\d{6}$/.test(otp)) {
      showAuthError('Please enter all 6 digits of your mobile verification OTP.');
      focusIncompletePinOtp('reg-mobile-otp');
      return;
    }

    if (verifyBtn) {
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying...';
    }
    const res = await Store.verifyMobileOtp(phone, otp);
    if (verifyBtn) {
      verifyBtn.disabled = false;
      verifyBtn.innerHTML = '<span>Verify &amp; Proceed to Sign Up</span><i class="fa-solid fa-arrow-right"></i>';
    }
    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Invalid OTP. Please try again.');
      setPinOtpValue('reg-mobile-otp', '');
      focusIncompletePinOtp('reg-mobile-otp');
      return;
    }

    showAuthError('');
    if (otpCooldownInterval) {
      clearInterval(otpCooldownInterval);
      otpCooldownInterval = null;
    }
    regPhoneVerification = { phone, token: res.verification_token };
    setAuthMode('signup', phone);
    showToast('Mobile number verified! Complete your sign-up details.', 'success');
  };

  window.startForgotPinFlow = function () {
    const phone = normalizePhone(authActivePhone || document.getElementById('auth-phone')?.value || '');
    if (!/^\d{10}$/.test(phone)) {
      setAuthMode('phone');
      showAuthError('Enter your 10-digit registered mobile number first.');
      return;
    }
    resetForgotOtpState(false);
    setAuthMode('forgot-otp', phone);
  };

  window.backToPinLogin = function () {
    if (forgotCooldownInterval) {
      clearInterval(forgotCooldownInterval);
      forgotCooldownInterval = null;
    }
    resetForgotOtpState(false);
    setAuthMode('pin', authActivePhone);
  };

  window.handleSendForgotOtp = async function () {
    const phone = normalizePhone(authActivePhone || document.getElementById('auth-phone')?.value || '');
    const sendBtn = document.getElementById('forgot-send-otp-btn');
    const hintEl = document.getElementById('forgot-otp-hint');
    const panelEl = document.getElementById('forgot-otp-panel');

    if (!/^\d{10}$/.test(phone)) {
      setAuthMode('phone');
      showAuthError('Enter a valid 10-digit mobile number before requesting reset OTP.');
      return;
    }

    showAuthError('');
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.innerHTML = '<span>Generating Reset OTP...</span>';
    }

    const res = await Store.requestForgotPinOtp(phone);
    if (!res || !res.ok) {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Generate Reset OTP</span>';
      }
      showAuthError((res && res.error) || 'Could not generate reset OTP.');
      return;
    }

    forgotPhoneVerification = { phone, token: '' };
    if (panelEl) {
      panelEl.classList.remove('hidden');
      hydratePinOtpFields(panelEl);
      setPinOtpValue('forgot-mobile-otp', '');
      focusIncompletePinOtp('forgot-mobile-otp');
    }
    if (hintEl) {
      if (res.test_otp) {
        hintEl.textContent = `Test OTP: ${res.test_otp}`;
        hintEl.className = 'text-xs font-black px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300';
      } else {
        hintEl.textContent = `OTP sent to +91 ${phone}`;
        hintEl.className = 'text-[11px] font-semibold text-brand-blue';
      }
    }
    showToast(
      res.test_otp
        ? `Reset PIN OTP for ${phone}: ${res.test_otp} (Test Mode)`
        : `6-digit reset OTP sent to +91 ${phone}`,
      'info'
    );

    if (forgotCooldownInterval) clearInterval(forgotCooldownInterval);
    let secs = 30;
    if (sendBtn) sendBtn.textContent = `Resend OTP (${secs}s)`;
    forgotCooldownInterval = setInterval(() => {
      secs -= 1;
      if (!sendBtn) return;
      if (secs <= 0) {
        clearInterval(forgotCooldownInterval);
        forgotCooldownInterval = null;
        if (!forgotPhoneVerification.token) {
          sendBtn.disabled = false;
          sendBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i><span>Resend Reset OTP</span>';
        }
      } else if (!forgotPhoneVerification.token) {
        sendBtn.textContent = `Resend OTP (${secs}s)`;
      }
    }, 1000);
  };

  window.handleVerifyForgotOtp = async function () {
    const phone = normalizePhone(authActivePhone || document.getElementById('auth-phone')?.value || '');
    const otp = (document.getElementById('forgot-mobile-otp')?.value || '').trim();
    const verifyBtn = document.getElementById('forgot-verify-otp-btn');

    if (!/^\d{6}$/.test(otp)) {
      showAuthError('Please enter all 6 digits of your verification OTP.');
      focusIncompletePinOtp('forgot-mobile-otp');
      return;
    }

    if (verifyBtn) {
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying...';
    }
    const res = await Store.verifyMobileOtp(phone, otp, 'forgot_pin');
    if (verifyBtn) {
      verifyBtn.disabled = false;
      verifyBtn.innerHTML = '<span>Verify OTP &amp; Reset PIN</span><i class="fa-solid fa-arrow-right"></i>';
    }
    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Invalid OTP. Please try again.');
      setPinOtpValue('forgot-mobile-otp', '');
      focusIncompletePinOtp('forgot-mobile-otp');
      return;
    }

    showAuthError('');
    if (forgotCooldownInterval) {
      clearInterval(forgotCooldownInterval);
      forgotCooldownInterval = null;
    }
    forgotPhoneVerification = { phone, token: res.verification_token };
    setAuthMode('forgot-reset', phone);
    showToast('Mobile number verified! Enter your new 6-digit PIN.', 'success');
  };

  window.handleResetForgottenPin = async function (e) {
    e.preventDefault();
    const phone = normalizePhone(forgotPhoneVerification.phone || authActivePhone || document.getElementById('auth-phone')?.value || '');
    const newPin = (document.getElementById('forgot-new-pin')?.value || '').trim();
    const confirmPin = (document.getElementById('forgot-confirm-pin')?.value || '').trim();
    const saveBtn = document.getElementById('forgot-save-pin-btn');

    if (!/^\d{10}$/.test(phone) || !forgotPhoneVerification.token) {
      setAuthMode('forgot-otp', phone);
      showAuthError('Please verify your mobile number with OTP first.');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      showAuthError('New PIN must be exactly 6 numeric digits.');
      focusIncompletePinOtp('forgot-new-pin');
      return;
    }
    if (newPin !== confirmPin) {
      showAuthError('New PIN and Confirm PIN do not match.');
      setPinOtpValue('forgot-confirm-pin', '');
      focusIncompletePinOtp('forgot-confirm-pin');
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span>Updating PIN...</span>';
    }
    const res = await Store.resetPinWithOtp({
      phone,
      verificationToken: forgotPhoneVerification.token,
      newPin
    });
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<span>Reset PIN &amp; Sign In</span><i class="fa-solid fa-check-circle text-brand-greenLight"></i>';
    }

    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Could not reset PIN.');
      return;
    }

    state = res.state || Store.loadState();
    resetForgotOtpState(false);
    setPinOtpValue('forgot-new-pin', '');
    setPinOtpValue('forgot-confirm-pin', '');
    showAuthError('');
    activeTab = getDefaultTabForRole(res.user.role);
    showToast('Your 6-digit PIN has been reset and you are signed in!', 'success');
    renderApp();
  };

  window.handleLogin = async function (e) {
    e.preventDefault();
    const identifier = normalizePhone(authActivePhone || document.getElementById('login-identifier')?.value || document.getElementById('auth-phone')?.value || '');
    const pin = (document.getElementById('login-password')?.value || '').trim();

    if (!/^\d{10}$/.test(identifier)) {
      setAuthMode('phone');
      showAuthError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      showAuthError('Please enter all 6 digits of your numeric PIN.');
      focusIncompletePinOtp('login-password');
      return;
    }

    const res = await Store.authLogin(identifier, pin);
    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Sign in failed.');
      setPinOtpValue('login-password', '');
      focusIncompletePinOtp('login-password');
      return;
    }

    state = res.state || Store.loadState();
    setPinOtpValue('login-password', '');
    showAuthError('');
    activeTab = getDefaultTabForRole(res.user.role);
    showToast(`Signed in as ${res.user.name}`, 'success');
    renderApp();
  };

  window.handleRegister = async function (e) {
    e.preventDefault();
    // Public registration strictly creates a Passenger account only; SuperAdmin assigns other roles manually.
    const role = 'passenger';
    const name = document.getElementById('reg-name').value.trim();
    const phone = normalizePhone(regPhoneVerification.phone || authActivePhone || document.getElementById('auth-phone')?.value || '');
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const city = document.getElementById('reg-city').value.trim();
    const pin = (document.getElementById('reg-password').value || '').trim();

    if (!/^\d{10}$/.test(phone)) {
      setAuthMode('phone');
      showAuthError('Mobile number must be exactly 10 digits.');
      return;
    }

    if (!regPhoneVerification.token || regPhoneVerification.phone !== phone) {
      setAuthMode('otp', phone);
      showAuthError('Please verify your 10-digit mobile number with OTP first.');
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      showAuthError('Please enter all 6 digits of your numeric PIN.');
      focusIncompletePinOtp('reg-password');
      return;
    }

    const res = await Store.authRegister({
      name,
      phone,
      email,
      city,
      pin,
      verificationToken: regPhoneVerification.token
    });
    if (!res || !res.ok) {
      showAuthError((res && res.error) || 'Could not create account.');
      return;
    }

    state = res.state || Store.loadState();
    resetAuthToPhone();
    showAuthError('');
    activeTab = getDefaultTabForRole(role);
    showToast(`Account created for ${name}!`, 'success');
    renderApp();
  };

  window.handleLogout = function () {
    state.currentUserId = null;
    Store.saveState(state);
    resetAuthToPhone();
    notifiedInitUserId = null;
    seenNotificationIds.clear();
    pendingReadNotificationIds.clear();
    latestNotificationData = { unreadCount: 0, notifications: [], devices: [] };
    updateNotificationBadge(0);
    document.body.classList.remove('mobile-preview-mode');
    showToast('Signed out cleanly.', 'info');
    renderApp();
  };

  window.handleResetDemo = function () {
    if (!requireSuperAdminDbAccess()) return;
    if (!window.confirm('Clear all rides, bookings, parcels, and extra users to start fresh (Super Admin only)?')) return;
    state = Store.resetDemoState();
    activeTab = '';
    closeModal();
    showToast('Database cleared to fresh state (Super Admin only).', 'info');
    renderApp();
  };

  window.toggleMobilePreview = function () {
    const isMobile = document.body.classList.toggle('mobile-preview-mode');
    const lbl = document.getElementById('mobile-preview-label');
    if (lbl) lbl.textContent = isMobile ? 'Desktop View' : 'Mobile View';
  };

  function getDefaultTabForRole(role) {
    if (role === 'admin' || role === 'superadmin') return 'overview';
    if (role === 'vendor') return 'shared';
    if (role === 'helper') return 'manifest';
    return 'search';
  }

  function getNavItemsForRole(role) {
    if (role === 'admin' || role === 'superadmin') {
      const items = [
        { id: 'overview', label: 'Analytics', icon: 'fa-chart-pie' },
        { id: 'rides', label: 'Post & Rides', icon: 'fa-route' },
        { id: 'requests', label: 'Bookings', icon: 'fa-inbox' },
        { id: 'rules', label: 'Rules & Rates', icon: 'fa-sliders' },
        { id: 'settings', label: 'Settings', icon: 'fa-gear' }
      ];
      if (role === 'superadmin') {
        items.splice(3, 0, { id: 'users', label: 'Users & Roles', icon: 'fa-users-gear' });
      }
      return items;
    }
    if (role === 'vendor') {
      return [
        { id: 'shared', label: 'Shared Rides', icon: 'fa-car-side' },
        { id: 'vendor-analytics', label: 'Earnings', icon: 'fa-chart-line' },
        { id: 'settings', label: 'Settings', icon: 'fa-gear' }
      ];
    }
    if (role === 'helper') {
      return [
        { id: 'manifest', label: 'Manifest', icon: 'fa-clipboard-check' },
        { id: 'settings', label: 'Settings', icon: 'fa-gear' }
      ];
    }
    return [
      { id: 'search', label: 'Book Ride', icon: 'fa-magnifying-glass-location' },
      { id: 'parcel', label: 'Send Parcel', icon: 'fa-box-open' },
      { id: 'bookings', label: 'My Trips', icon: 'fa-ticket' },
      { id: 'analytics', label: 'Savings', icon: 'fa-piggy-bank' },
      { id: 'settings', label: 'Settings', icon: 'fa-gear' }
    ];
  }

  window.navigateTo = function (tabId) {
    if (tabId === 'rules' && activeTab !== 'rules') {
      adminRulesTab = null;
      adminRulesEditCtx = null;
    }
    activeTab = tabId;
    renderApp();
    const scrollArea = document.getElementById('app-scroll-area');
    if (scrollArea) scrollArea.scrollTop = 0;
  };

  // =========================================================
  // 2. MAIN APP SHELL RENDERER
  // =========================================================
  function renderApp() {
    const user = getCurrentUser();
    updateCloudStatusBadge();
    const authScreen = document.getElementById('auth-screen');
    const appShell = document.getElementById('app-shell');

    if (!user) {
      authScreen.classList.remove('hidden');
      appShell.classList.add('hidden');
      return;
    }

    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');

    const navItems = getNavItemsForRole(user.role);
    if (!activeTab || (activeTab !== 'notifications' && activeTab !== 'settings' && !navItems.some(n => n.id === activeTab))) {
      activeTab = getDefaultTabForRole(user.role);
    }

    const badgeEl = document.getElementById('header-role-badge');
    if (badgeEl) {
      badgeEl.classList.add('hidden');
      badgeEl.textContent = '';
    }

    const greetEl = document.getElementById('header-user-greeting');
    if (greetEl) greetEl.textContent = `${user.name} • ${user.phone}`;
    detectAndRegisterMobilePushToken(user);
    syncNotifications(false);

    // Sidebar Navigation
    const sidebarNav = document.getElementById('sidebar-nav');
    sidebarNav.innerHTML = navItems.map(item => {
      const isActive = item.id === activeTab;
      const pendingBadge = getNavBadgeCount(user, item.id);
      return `
        <button type="button" onclick="navigateTo('${item.id}')"
          class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
            isActive
              ? 'bg-brand-blue text-white shadow-md'
              : 'text-slate-600 hover:text-brand-blue hover:bg-blue-50 border border-transparent'
          }">
          <span class="flex items-center gap-3">
            <i class="fa-solid ${item.icon} w-4 text-center ${isActive ? 'text-brand-greenLight' : 'text-blue-500'}"></i>
            <span>${escapeHtml(item.label)}</span>
          </span>
          ${pendingBadge > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-green text-brand-blueDeep">${pendingBadge}</span>` : ''}
        </button>
      `;
    }).join('');

    // Mobile Bottom Navigation (Settings lives in Top App Bar gear icon, not bottom bar)
    const mobileNav = document.getElementById('mobile-bottom-nav');
    const bottomNavItems = navItems.filter(item => item.id !== 'settings');
    mobileNav.innerHTML = bottomNavItems.map(item => {
      const isActive = item.id === activeTab;
      const pendingBadge = getNavBadgeCount(user, item.id);
      return `
        <button type="button" onclick="navigateTo('${item.id}')"
          class="relative flex flex-col items-center justify-center py-1 px-2 rounded-xl transition flex-1 ${
            isActive ? 'text-brand-blue bg-blue-50' : 'text-slate-600 hover:text-brand-blue'
          }">
          <i class="fa-solid ${item.icon} text-base mb-0.5"></i>
          <span class="text-[10px] font-bold truncate max-w-[68px]">${escapeHtml(item.label)}</span>
          ${pendingBadge > 0 ? `<span class="absolute top-0.5 right-3 w-4 h-4 rounded-full bg-brand-green text-brand-blueDeep text-[9px] font-black flex items-center justify-center border border-emerald-400">${pendingBadge}</span>` : ''}
        </button>
      `;
    }).join('');

    const main = document.getElementById('main-view');
    if (activeTab === 'notifications') {
      main.innerHTML = renderNotificationsView(user);
    } else if (activeTab === 'settings') {
      main.innerHTML = renderSettingsView(user);
    } else if (user.role === 'passenger') {
      if (activeTab === 'search') main.innerHTML = renderPassengerSearchView(user, 'seat');
      else if (activeTab === 'parcel') main.innerHTML = renderPassengerSearchView(user, 'parcel');
      else if (activeTab === 'bookings') main.innerHTML = renderPassengerBookingsView(user);
      else if (activeTab === 'analytics') main.innerHTML = renderPassengerAnalyticsView(user);
    } else if (user.role === 'admin' || user.role === 'superadmin') {
      if (activeTab === 'overview') main.innerHTML = renderAdminOverviewView(user);
      else if (activeTab === 'rides') main.innerHTML = renderAdminRidesView(user);
      else if (activeTab === 'requests') main.innerHTML = renderAdminRequestsView(user);
      else if (activeTab === 'users' && user.role === 'superadmin') main.innerHTML = renderAdminUsersView(user);
      else if (activeTab === 'rules') main.innerHTML = renderAdminRulesView(user);
    } else if (user.role === 'vendor') {
      if (activeTab === 'shared') main.innerHTML = renderVendorSharedView(user);
      else if (activeTab === 'vendor-analytics') main.innerHTML = renderVendorAnalyticsView(user);
    } else if (user.role === 'helper') {
      main.innerHTML = renderHelperManifestView(user);
    }
    hydratePinOtpFields(main);
  }

  function getNavBadgeCount(user, tabId) {
    if ((user.role === 'admin' || user.role === 'superadmin') && tabId === 'requests') {
      const pendingSeats = state.seatBookings.filter(b => b.status === 'pending').length;
      const pendingParcels = state.parcelBookings.filter(p => p.status === 'pending').length;
      return pendingSeats + pendingParcels;
    }
    if (user.role === 'vendor' && tabId === 'shared') {
      return state.seatBookings.filter(b => b.vendorId === user.id && b.vendorStatus === 'accepted').length;
    }
    return 0;
  }

  // =========================================================
  // 3. PASSENGER VIEWS & FLOWS
  // =========================================================
  function getCityDatalistHtml() {
    const known = new Set([...(state.backendConfig.popularCities || [])]);
    (Store.MAHARASHTRA_CITIES || []).forEach(g => {
      (g.cities || []).forEach(c => known.add(c));
    });
    return `
      <datalist id="dailycab-cities">
        ${Array.from(known).map(c => `<option value="${escapeHtml(c)}">`).join('')}
      </datalist>
    `;
  }

  function filterUpcomingRides(requireParcel = false) {
    const today = Store.getOffsetDate(0);
    const srcQ = (passengerSearchFilter.source || '').trim().toLowerCase();
    const dstQ = (passengerSearchFilter.destination || '').trim().toLowerCase();
    return state.rides
      .filter(r => r.date >= today)
      .filter(r => !requireParcel || r.parcelEnabled)
      .filter(r => {
        if (passengerSearchFilter.date && r.date !== passengerSearchFilter.date) return false;
        if (srcQ || dstQ) {
          const via = Array.isArray(r.viaPoints) ? r.viaPoints : [];
          const stops = [r.source, ...via, r.destination].filter(Boolean);
          const sIdx = srcQ ? stops.findIndex(s => s.toLowerCase().includes(srcQ)) : 0;
          if (sIdx < 0 || (srcQ && sIdx >= stops.length - 1)) return false;
          if (dstQ) {
            let dIdx = -1;
            for (let i = sIdx + 1; i < stops.length; i += 1) {
              if (stops[i].toLowerCase().includes(dstQ)) {
                dIdx = i;
                break;
              }
            }
            if (dIdx < 0) return false;
          }
        }
        return true;
      })
      .sort((a, b) => (a.date + a.departureTime).localeCompare(b.date + b.departureTime));
  }

  window.updatePassengerSearch = function (e) {
    if (e) e.preventDefault();
    passengerSearchFilter.date = (document.getElementById('pax-search-date')?.value || '').trim();
    passengerSearchFilter.source = (document.getElementById('pax-search-src')?.value || '').trim();
    passengerSearchFilter.destination = (document.getElementById('pax-search-dst')?.value || '').trim();
    renderApp();
  };

  window.clearPassengerSearch = function () {
    passengerSearchFilter = { date: '', source: '', destination: '' };
    renderApp();
  };

  window.swapPassengerCities = function () {
    const srcEl = document.getElementById('pax-search-src');
    const dstEl = document.getElementById('pax-search-dst');
    if (srcEl && dstEl) {
      const tmp = srcEl.value;
      srcEl.value = dstEl.value;
      dstEl.value = tmp;
      passengerSearchFilter.source = srcEl.value.trim();
      passengerSearchFilter.destination = dstEl.value.trim();
      renderApp();
    }
  };

  function renderPassengerSearchView(user, mode) {
    const isParcel = mode === 'parcel';
    const rides = filterUpcomingRides(isParcel);

    return `
      <div class="space-y-6">
        ${getCityDatalistHtml()}

        ${activePromoOffer ? `
          <div class="rounded-2xl p-4 bg-gradient-to-r from-emerald-50 to-blue-50 border-2 border-emerald-300 flex items-start justify-between gap-3 shadow-sm">
            <div class="flex items-start gap-3">
              <div class="w-10 h-10 rounded-xl bg-brand-green text-brand-blueDeep flex items-center justify-center shrink-0">
                <i class="fa-solid fa-gift text-base"></i>
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-black text-emerald-900 uppercase tracking-wider">Offer For You</span>
                  ${activePromoOffer.promoCode ? `<span class="px-2 py-0.5 rounded-full bg-brand-blue text-white text-[10px] font-mono font-bold">${escapeHtml(activePromoOffer.promoCode)}</span>` : ''}
                </div>
                <div class="font-display font-bold text-sm text-brand-blueDeep mt-0.5">${escapeHtml(activePromoOffer.title)}</div>
                <p class="text-xs text-slate-700 mt-0.5">${escapeHtml(activePromoOffer.body)}</p>
              </div>
            </div>
            <button type="button" onclick="activePromoOffer = null; renderApp();" class="w-7 h-7 rounded-full bg-white text-slate-500 hover:text-brand-blue flex items-center justify-center shrink-0">
              <i class="fa-solid fa-xmark text-xs"></i>
            </button>
          </div>
        ` : ''}

        <!-- Hero Search Banner -->
        <div class="futuristic-card rounded-3xl p-5 sm:p-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${isParcel ? 'bg-brand-greenLight text-lime-900 border border-emerald-300' : 'bg-blue-100 text-brand-blueDeep border border-blue-200'}">
                <i class="fa-solid ${isParcel ? 'fa-box-open' : 'fa-taxi'}"></i>
                ${isParcel ? 'Door-to-Door Highway Parcel' : 'Seat Sharing & Daily Rides'}
              </span>
              <h1 class="font-display font-black text-2xl text-brand-blueDeep mt-2">
                ${isParcel ? 'Send a Parcel on Upcoming Rides' : 'Search & Book Your Ride'}
              </h1>
              <p class="text-xs text-slate-600 mt-0.5">
                ${isParcel
                  ? 'Enter source & destination to pick a ride, check probable parcel rates, and confirm.'
                  : 'Search by travel date OR enter source & destination to view all upcoming rides.'}
              </p>
            </div>
            <button type="button" onclick="navigateTo('${isParcel ? 'search' : 'parcel'}')"
              class="self-start px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue transition flex items-center gap-2">
              <i class="fa-solid ${isParcel ? 'fa-chair' : 'fa-box'}"></i>
              Switch to ${isParcel ? 'Seat Booking' : 'Parcel Booking'}
            </button>
          </div>

          <form onsubmit="updatePassengerSearch(event)" class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div class="sm:col-span-4">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Source City</label>
              <input id="pax-search-src" list="dailycab-cities" type="text" value="${escapeHtml(passengerSearchFilter.source)}"
                placeholder="e.g. Shrirampur"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900 placeholder-slate-400">
            </div>

            <div class="sm:col-span-1 flex justify-center">
              <button type="button" onclick="swapPassengerCities()" title="Swap Source & Destination"
                class="w-10 h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-brand-blueDeep flex items-center justify-center transition">
                <i class="fa-solid fa-right-left"></i>
              </button>
            </div>

            <div class="sm:col-span-4">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Destination City</label>
              <input id="pax-search-dst" list="dailycab-cities" type="text" value="${escapeHtml(passengerSearchFilter.destination)}"
                placeholder="e.g. Pune"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900 placeholder-slate-400">
            </div>

            <div class="sm:col-span-3">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Travel Date (Optional)</label>
              <input id="pax-search-date" type="date" value="${escapeHtml(passengerSearchFilter.date)}"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>

            <div class="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" class="px-5 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                <i class="fa-solid fa-magnifying-glass text-brand-greenLight"></i> Find Upcoming Rides
              </button>
              ${(passengerSearchFilter.date || passengerSearchFilter.source || passengerSearchFilter.destination)
                ? `<button type="button" onclick="clearPassengerSearch()" class="px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-brand-blue">Show All Upcoming Days</button>`
                : ''}
            </div>
          </form>
        </div>

        <!-- Available Rides List -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-display font-bold text-lg text-brand-blueDeep">
              Available Rides (${rides.length})
            </h2>
            <span class="text-xs text-slate-600">Tap a ride to ${isParcel ? 'book parcel' : 'select seats & pay'}</span>
          </div>

          ${rides.length === 0 ? `
            <div class="p-8 rounded-3xl bg-white border border-blue-200 text-center space-y-2 shadow-sm">
              <i class="fa-solid fa-route text-3xl text-blue-300"></i>
              <p class="text-sm font-semibold text-slate-700">No upcoming rides match your current filter.</p>
              <button type="button" onclick="clearPassengerSearch()" class="px-4 py-2 rounded-xl bg-blue-50 text-brand-blue text-xs font-bold border border-blue-200">
                View All Upcoming Rides
              </button>
            </div>
          ` : `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              ${rides.map(ride => renderRideCardForPassenger(ride, isParcel)).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderRideCardForPassenger(ride, isParcel) {
    const stats = Store.getRideStats(state, ride.id);
    const isCapacityFull = stats.remainingPrimarySeats === 0;

    return `
      <div class="glass-panel-dark rounded-3xl p-5 hover-lift flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2 text-xs font-bold text-brand-blue">
                <span><i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(Store.formatDateLabel(ride.date))}</span>
                <span class="text-blue-200">•</span>
                <span><i class="fa-regular fa-clock mr-1"></i>${escapeHtml(Store.formatTime12h(ride.departureTime))}</span>
              </div>
              <div class="font-display font-bold text-lg text-brand-blueDeep mt-1 flex items-center gap-2 flex-wrap">
                <span>${escapeHtml(ride.source)}</span>
                <i class="fa-solid fa-arrow-right-long text-emerald-500 text-sm"></i>
                <span>${escapeHtml(ride.destination)}</span>
              </div>
            </div>

            <div class="text-right shrink-0">
              <div class="text-xs text-slate-600">${isParcel ? 'Parcel from' : 'Per Seat'}</div>
              <div class="font-display font-black text-xl text-brand-blue">
                ${isParcel ? '₹120+' : Store.formatCurrency(ride.pricePerSeat)}
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-brand-blueDeep font-medium">
              <i class="fa-solid fa-car text-brand-blue mr-1.5"></i>${escapeHtml(ride.vehicleName)}
            </span>
            ${Array.isArray(ride.viaPoints) && ride.viaPoints.length > 0 ? `
              <span class="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 font-medium">
                <i class="fa-solid fa-road text-brand-blue mr-1"></i>Via: ${escapeHtml(ride.viaPoints.join(' → '))}
              </span>
            ` : ''}
            ${ride.pickupPoint || ride.dropPoint ? `
              <span class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium">
                <i class="fa-solid fa-location-dot text-emerald-600 mr-1"></i>${escapeHtml(ride.pickupPoint || ride.source)} → ${escapeHtml(ride.dropPoint || ride.destination)}
              </span>
            ` : ''}
            <span class="px-2.5 py-1 rounded-lg ${isCapacityFull ? 'bg-emerald-100 border-emerald-300 text-lime-900' : 'bg-blue-50 border-blue-200 text-brand-blue'} border font-semibold">
              ${isCapacityFull
                ? `<i class="fa-solid fa-bolt mr-1"></i>High Demand (Partner Cab Backup Available)`
                : `<i class="fa-solid fa-chair mr-1"></i>${stats.remainingPrimarySeats} of ${ride.capacity} primary seats open`}
            </span>
            ${ride.parcelEnabled ? `
              <span class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-lime-900 font-semibold">
                <i class="fa-solid fa-box mr-1"></i>Parcel OK
              </span>` : ''}
          </div>

          ${ride.notes ? `<p class="text-xs text-slate-600">${escapeHtml(ride.notes)}</p>` : ''}
        </div>

        <div class="flex items-center gap-2 pt-2 border-t border-blue-200">
          ${isParcel ? `
            <button type="button" onclick="openParcelBookingModal('${ride.id}')"
              class="flex-1 py-2.5 px-4 rounded-xl btn-cab-green font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2">
              <i class="fa-solid fa-box-open"></i> Book Parcel on This Ride
            </button>
          ` : `
            <button type="button" onclick="openSeatBookingModal('${ride.id}')"
              class="flex-1 py-2.5 px-4 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2">
              <i class="fa-solid fa-chair text-brand-greenLight"></i> Select Seats &amp; Book
            </button>
            ${ride.parcelEnabled ? `
              <button type="button" onclick="openParcelBookingModal('${ride.id}')"
                class="py-2.5 px-3.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-xs font-bold text-lime-900 transition flex items-center gap-1.5">
                <i class="fa-solid fa-box"></i> Parcel
              </button>
            ` : ''}
          `}
        </div>
      </div>
    `;
  }

  function getRoutePointsForCity(city, preferredPoint = '') {
    const map = (state.backendConfig && state.backendConfig.routePoints) || {};
    const target = String(city || '').trim();
    let list = [];
    if (target) {
      if (Array.isArray(map[target])) {
        list = [...map[target]];
      } else {
        const lower = target.toLowerCase();
        const key = Object.keys(map).find(k => k.toLowerCase() === lower || k.toLowerCase().includes(lower) || lower.includes(k.toLowerCase()));
        if (key && Array.isArray(map[key])) list = [...map[key]];
      }
      if (list.length === 0) {
        list = [`${target} Main Bus Stand`, `${target} Highway Bypass`, `${target} City Center`];
      }
    }
    if (preferredPoint && !list.includes(preferredPoint)) {
      list.unshift(preferredPoint);
    }
    return list;
  }

  function getBookingPointsForRide(ride, mode, preferredPoint = '') {
    const explicitSpots = mode === 'pickup' ? ride.pickupSpots : ride.dropSpots;
    if (Array.isArray(explicitSpots) && explicitSpots.length > 0) {
      const list = explicitSpots.map(s => String(s || '').trim()).filter(Boolean);
      if (preferredPoint && !list.includes(preferredPoint)) {
        list.unshift(preferredPoint);
      }
      return list;
    }
    const primaryCity = mode === 'pickup' ? ride.source : ride.destination;
    const pts = [...getRoutePointsForCity(primaryCity)];
    const via = Array.isArray(ride.viaPoints) ? ride.viaPoints : [];
    via.forEach(vCity => {
      getRoutePointsForCity(vCity).forEach(pt => {
        const label = pt.toLowerCase().includes(vCity.toLowerCase()) ? `${pt} (Via)` : `${vCity} — ${pt} (Via)`;
        if (!pts.includes(label)) pts.push(label);
      });
    });
    if (preferredPoint && !pts.includes(preferredPoint)) {
      pts.unshift(preferredPoint);
    }
    return pts;
  }

  // --- Seat Booking Modal ---
  window.openSeatBookingModal = function (rideId) {
    const ride = state.rides.find(r => r.id === rideId);
    if (!ride) return;
    const user = getCurrentUser();
    const defaultPickup = (Array.isArray(ride.pickupSpots) && ride.pickupSpots[0]) || ride.pickupPoint || getRoutePointsForCity(ride.source)[0] || ride.source;
    const defaultDrop = (Array.isArray(ride.dropSpots) && ride.dropSpots[0]) || ride.dropPoint || getRoutePointsForCity(ride.destination)[0] || ride.destination;
    activeModalContext = {
      type: 'seat',
      step: 1,
      rideId,
      seats: 1,
      pickupPoint: defaultPickup,
      dropPoint: defaultDrop,
      preferredTime: ride.departureTime,
      passengerPhone: user.phone,
      paymentMethod: 'UPI (Google Pay / PhonePe)'
    };
    renderSeatBookingModal();
  };

  function renderSeatBookingModal() {
    const ctx = activeModalContext;
    const ride = state.rides.find(r => r.id === ctx.rideId);
    const total = Number(ctx.seats) * Number(ride.pricePerSeat);
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    if (ctx.step === 1) {
      modalCard.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Step 1 of 2 • Select Seats &amp; Time</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)}</h3>
            <p class="text-xs text-slate-600">${escapeHtml(Store.formatDateLabel(ride.date))} • ${escapeHtml(Store.formatTime12h(ride.departureTime))} • ${escapeHtml(ride.vehicleName)}</p>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onsubmit="goToSeatConfirmStep(event)" class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Number of Seats</label>
              <select id="bk-seats" onchange="updateSeatDraftPrice(${ride.pricePerSeat})"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${Number(ctx.seats) === n ? 'selected' : ''}>${n} Seat${n > 1 ? 's' : ''}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Preferred Pickup Time</label>
              <input id="bk-time" type="time" value="${escapeHtml(ctx.preferredTime)}" required
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Pickup Point (${escapeHtml(ride.source)}${Array.isArray(ride.viaPoints) && ride.viaPoints.length ? ' / Via' : ''})</label>
              <select id="bk-pickup" required class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${getBookingPointsForRide(ride, 'pickup', ctx.pickupPoint).map(pt => `
                  <option value="${escapeHtml(pt)}" ${ctx.pickupPoint === pt ? 'selected' : ''}>${escapeHtml(pt)}</option>
                `).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Drop Point (${escapeHtml(ride.destination)}${Array.isArray(ride.viaPoints) && ride.viaPoints.length ? ' / Via' : ''})</label>
              <select id="bk-drop" required class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${getBookingPointsForRide(ride, 'drop', ctx.dropPoint).map(pt => `
                  <option value="${escapeHtml(pt)}" ${ctx.dropPoint === pt ? 'selected' : ''}>${escapeHtml(pt)}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Contact Mobile Number</label>
            <input id="bk-phone" type="tel" value="${escapeHtml(ctx.passengerPhone)}" required
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
          </div>

          <div class="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between">
            <div>
              <div class="text-xs font-bold text-brand-blueDeep">Estimated Total (${Store.formatCurrency(ride.pricePerSeat)} / seat)</div>
              <div class="text-[11px] text-slate-600">Next: Review summary &amp; booking rules</div>
            </div>
            <div id="bk-live-total" class="font-display font-black text-2xl text-brand-blue">${Store.formatCurrency(total)}</div>
          </div>

          <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            Continue to Confirmation &amp; Rules <i class="fa-solid fa-arrow-right ml-1 text-brand-greenLight"></i>
          </button>
        </form>
      `;
    } else if (ctx.step === 2) {
      modalCard.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Step 2 of 2 • Booking Confirmation</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Review Summary &amp; Rules</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2 text-xs">
            <div class="flex justify-between"><span class="text-slate-600">Route</span><span class="font-bold text-brand-blueDeep">${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Date &amp; Departure</span><span class="font-semibold text-brand-blue">${escapeHtml(Store.formatDateLabel(ride.date))} • ${escapeHtml(Store.formatTime12h(ctx.preferredTime))}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Vehicle</span><span class="font-semibold text-slate-800">${escapeHtml(ride.vehicleName)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Pickup → Drop</span><span class="font-semibold text-slate-800">${escapeHtml(ctx.pickupPoint)} → ${escapeHtml(ctx.dropPoint)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Seats Booked</span><span class="font-bold text-brand-blue">${ctx.seats} Seat${ctx.seats > 1 ? 's' : ''} × ${Store.formatCurrency(ride.pricePerSeat)}</span></div>
            <div class="pt-2 border-t border-blue-200 flex justify-between items-center">
              <span class="font-bold text-sm text-brand-blueDeep">Total Amount to Pay</span>
              <span class="font-display font-black text-2xl text-brand-blue">${Store.formatCurrency(total)}</span>
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-brand-greenLight border border-lime-300 space-y-2">
            <span class="text-xs font-bold uppercase tracking-wider text-lime-900 flex items-center gap-1.5">
              <i class="fa-solid fa-server"></i> Booking Rules (Live Backend Policy)
            </span>
            <ul class="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              ${state.backendConfig.bookingRules.map(rule => {
                const isReq = /^\[required\]\s*/i.test(String(rule || ''));
                const txt = isReq ? String(rule).replace(/^\[required\]\s*/i, '') : String(rule || '');
                return `<li>${isReq ? '<span class="inline-block mr-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-black uppercase">Required</span>' : ''}${escapeHtml(txt)}</li>`;
              }).join('')}
            </ul>
          </div>

          <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
            <button type="button" onclick="activeModalContext.step = 1; renderSeatBookingModal();"
              class="w-full sm:w-auto px-5 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue text-center">
              Back
            </button>
            <button type="button" onclick="confirmSeatAndOpenGateway()"
              class="w-full sm:flex-1 px-4 py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 whitespace-nowrap">
              <i class="fa-solid fa-lock text-brand-greenLight"></i>
              <span>Confirm Booking &amp; Pay</span>
            </button>
          </div>
        </div>
      `;
    } else if (ctx.step === 3) {
      modalCard.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Payment Gateway Redirect</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Complete Payment (${Store.formatCurrency(total)})</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="space-y-4">
          <div class="p-3.5 rounded-2xl bg-blue-100/80 border border-blue-300 text-xs text-brand-blueDeep flex items-center gap-2.5">
            <i class="fa-solid fa-shield-halved text-brand-blue text-lg"></i>
            <div>
              <div class="font-bold">Booking Request Created: ${escapeHtml(ctx.createdBookingId)}</div>
              <div class="text-[11px] text-slate-600">Choose a payment option below to simulate the gateway redirect, or pay after Admin confirmation.</div>
            </div>
          </div>

          <div class="space-y-2">
            ${['UPI (Google Pay / PhonePe / Paytm)', 'Debit / Credit Card', 'Net Banking', 'Pay After Admin Approval'].map((method, idx) => `
              <label class="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-blue-200 cursor-pointer hover:border-brand-blue transition">
                <span class="flex items-center gap-3 text-xs font-semibold text-slate-900">
                  <input type="radio" name="gw-method" value="${escapeHtml(method)}" ${idx === 0 ? 'checked' : ''} class="accent-blue-600">
                  <span>${escapeHtml(method)}</span>
                </span>
                <i class="fa-solid ${idx === 0 ? 'fa-qrcode text-brand-blue' : idx === 1 ? 'fa-credit-card text-blue-600' : idx === 2 ? 'fa-building-columns text-sky-700' : 'fa-clock text-emerald-600'}"></i>
              </label>
            `).join('')}
          </div>

          <button type="button" onclick="finalizePaymentGateway()"
            class="w-full py-3.5 rounded-xl btn-cab-green font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2">
            <i class="fa-solid fa-check-double"></i> Authorize &amp; Finish Booking
          </button>
        </div>
      `;
    }
  }

  window.updateSeatDraftPrice = function (pricePerSeat) {
    const seats = Number(document.getElementById('bk-seats').value || 1);
    const el = document.getElementById('bk-live-total');
    if (el) el.textContent = Store.formatCurrency(seats * pricePerSeat);
  };

  window.goToSeatConfirmStep = function (e) {
    e.preventDefault();
    activeModalContext.seats = Number(document.getElementById('bk-seats').value || 1);
    activeModalContext.preferredTime = document.getElementById('bk-time').value;
    activeModalContext.pickupPoint = document.getElementById('bk-pickup').value.trim();
    activeModalContext.dropPoint = document.getElementById('bk-drop').value.trim();
    activeModalContext.passengerPhone = document.getElementById('bk-phone').value.trim();
    activeModalContext.step = 2;
    renderSeatBookingModal();
  };

  window.confirmSeatAndOpenGateway = function () {
    const ctx = activeModalContext;
    const user = getCurrentUser();
    const ride = state.rides.find(r => r.id === ctx.rideId);
    const newId = Store.generateId('BK');
    const total = ctx.seats * ride.pricePerSeat;

    state.seatBookings.unshift({
      id: newId,
      rideId: ride.id,
      passengerId: user.id,
      passengerName: user.name,
      passengerPhone: ctx.passengerPhone || user.phone,
      seats: ctx.seats,
      pickupPoint: ctx.pickupPoint,
      dropPoint: ctx.dropPoint,
      preferredTime: ctx.preferredTime,
      unitPrice: ride.pricePerSeat,
      totalAmount: total,
      paymentMethod: 'Gateway Pending',
      paymentStatus: 'Pending',
      status: 'pending',
      vendorId: null,
      vendorStatus: null,
      vendorSettlementToAdmin: 0,
      adminNote: 'Awaiting admin clarification & approval.',
      createdAt: Store.getOffsetDate(0)
    });

    Store.saveState(state);
    ctx.createdBookingId = newId;
    ctx.step = 3;
    renderSeatBookingModal();
  };

  window.finalizePaymentGateway = function () {
    const methodEl = document.querySelector('input[name="gw-method"]:checked');
    const method = methodEl ? methodEl.value : 'UPI';
    const booking = state.seatBookings.find(b => b.id === activeModalContext.createdBookingId);
    if (booking) {
      booking.paymentMethod = method;
      booking.paymentStatus = method.includes('After') ? 'Pay Later' : 'Paid';
      Store.saveState(state);
    }
    closeModal();
    activeTab = 'bookings';
    showToast(`Booking ${activeModalContext.createdBookingId} submitted! Admin will contact & confirm shortly.`, 'success');
    renderApp();
  };

  // --- Parcel Booking Modal ---
  window.openParcelBookingModal = function (rideId) {
    const ride = state.rides.find(r => r.id === rideId);
    if (!ride) return;
    activeModalContext = {
      type: 'parcel',
      step: 1,
      rideId,
      parcelType: state.backendConfig.parcelTypes[0],
      parcelCategory: state.backendConfig.parcelCategories[0].id,
      weightId: state.backendConfig.parcelWeights[0].id,
      receiverName: '',
      receiverPhone: ''
    };
    renderParcelBookingModal();
  };

  function renderParcelBookingModal() {
    const ctx = activeModalContext;
    const ride = state.rides.find(r => r.id === ctx.rideId);
    const rate = Store.calculateParcelPriceRange(state, ctx.weightId, ctx.parcelCategory);
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    if (ctx.step === 1) {
      modalCard.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-lime-800">Step 1 of 2 • Parcel Details</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Send Parcel: ${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)}</h3>
            <p class="text-xs text-slate-600">${escapeHtml(Store.formatDateLabel(ride.date))} • ${escapeHtml(Store.formatTime12h(ride.departureTime))}</p>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onsubmit="goToParcelConfirmStep(event)" class="space-y-3.5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Type of Parcel</label>
            <select id="pcl-type" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              ${state.backendConfig.parcelTypes.map(t => `<option value="${escapeHtml(t)}" ${ctx.parcelType === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Parcel Category</label>
              <select id="pcl-cat" onchange="refreshParcelEstimate()" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${state.backendConfig.parcelCategories.map(c => `<option value="${escapeHtml(c.id)}" ${ctx.parcelCategory === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Weight Category</label>
              <select id="pcl-weight" onchange="refreshParcelEstimate()" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${state.backendConfig.parcelWeights.map(w => `<option value="${escapeHtml(w.id)}" ${ctx.weightId === w.id ? 'selected' : ''}>${escapeHtml(w.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Receiver Name</label>
              <input id="pcl-rname" type="text" required value="${escapeHtml(ctx.receiverName)}" placeholder="Full name"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Receiver Mobile</label>
              <input id="pcl-rphone" type="tel" required value="${escapeHtml(ctx.receiverPhone)}" placeholder="10-digit mobile"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-brand-greenLight border border-lime-300 flex items-center justify-between">
            <div>
              <div class="text-xs font-bold text-lime-900">Probable Price Range</div>
              <div class="text-[11px] text-lime-900/80">Final fare confirmed by admin at weight check</div>
            </div>
            <div id="pcl-probable-range" class="font-display font-black text-xl text-brand-blueDeep">
              ${Store.formatCurrency(rate.min)} – ${Store.formatCurrency(rate.max)}
            </div>
          </div>

          <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            Review Parcel &amp; Rules <i class="fa-solid fa-arrow-right ml-1 text-brand-greenLight"></i>
          </button>
        </form>
      `;
    } else {
      modalCard.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Step 2 of 2 • Parcel Confirmation</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Confirm Parcel Booking</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="space-y-4">
          <div class="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2 text-xs">
            <div class="flex justify-between"><span class="text-slate-600">Route &amp; Date</span><span class="font-bold text-brand-blueDeep">${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)} (${escapeHtml(Store.formatDateLabel(ride.date))})</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Parcel Type</span><span class="font-semibold text-slate-900">${escapeHtml(ctx.parcelType)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Category</span><span class="font-semibold text-brand-blue">${escapeHtml(rate.categoryLabel)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Weight Category</span><span class="font-semibold text-slate-900">${escapeHtml(rate.weightLabel)}</span></div>
            <div class="flex justify-between"><span class="text-slate-600">Receiver</span><span class="font-semibold text-slate-900">${escapeHtml(ctx.receiverName)} (${escapeHtml(ctx.receiverPhone)})</span></div>
            <div class="pt-2 border-t border-blue-200 flex justify-between items-center">
              <span class="font-bold text-sm text-brand-blueDeep">Probable Rate Range</span>
              <span class="font-display font-black text-xl text-lime-900">${Store.formatCurrency(rate.min)} – ${Store.formatCurrency(rate.max)}</span>
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-brand-greenLight border border-lime-300 space-y-2">
            <div class="text-xs font-bold uppercase tracking-wider text-lime-900 flex items-center gap-1.5">
              <i class="fa-solid fa-server"></i> Parcel Rules (Backend Policy)
            </div>
            <ul class="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              ${state.backendConfig.parcelRules.map(rule => {
                const isReq = /^\[required\]\s*/i.test(String(rule || ''));
                const txt = isReq ? String(rule).replace(/^\[required\]\s*/i, '') : String(rule || '');
                return `<li>${isReq ? '<span class="inline-block mr-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-black uppercase">Required</span>' : ''}${escapeHtml(txt)}</li>`;
              }).join('')}
            </ul>
          </div>

          <div class="flex items-center gap-3">
            <button type="button" onclick="activeModalContext.step = 1; renderParcelBookingModal();"
              class="px-4 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue">
              Back
            </button>
            <button type="button" onclick="confirmParcelBooking()"
              class="flex-1 py-3 rounded-xl btn-cab-green font-black text-xs uppercase tracking-wider">
              Confirm Parcel Request <i class="fa-solid fa-box-open ml-1"></i>
            </button>
          </div>
        </div>
      `;
    }
  }

  window.refreshParcelEstimate = function () {
    const wId = document.getElementById('pcl-weight').value;
    const catId = document.getElementById('pcl-cat').value;
    const rate = Store.calculateParcelPriceRange(state, wId, catId);
    const el = document.getElementById('pcl-probable-range');
    if (el) el.textContent = `${Store.formatCurrency(rate.min)} – ${Store.formatCurrency(rate.max)}`;
  };

  window.goToParcelConfirmStep = function (e) {
    e.preventDefault();
    activeModalContext.parcelType = document.getElementById('pcl-type').value;
    activeModalContext.parcelCategory = document.getElementById('pcl-cat').value;
    activeModalContext.weightId = document.getElementById('pcl-weight').value;
    activeModalContext.receiverName = document.getElementById('pcl-rname').value.trim();
    activeModalContext.receiverPhone = document.getElementById('pcl-rphone').value.trim();
    activeModalContext.step = 2;
    renderParcelBookingModal();
  };

  window.confirmParcelBooking = function () {
    const ctx = activeModalContext;
    const user = getCurrentUser();
    const ride = state.rides.find(r => r.id === ctx.rideId);
    const rate = Store.calculateParcelPriceRange(state, ctx.weightId, ctx.parcelCategory);
    const newId = Store.generateId('PCL');

    state.parcelBookings.unshift({
      id: newId,
      rideId: ride.id,
      passengerId: user.id,
      senderName: user.name,
      senderPhone: user.phone,
      receiverName: ctx.receiverName,
      receiverPhone: ctx.receiverPhone,
      source: ride.source,
      destination: ride.destination,
      parcelType: ctx.parcelType,
      parcelCategory: ctx.parcelCategory,
      weightId: ctx.weightId,
      weightLabel: rate.weightLabel,
      probableMin: rate.min,
      probableMax: rate.max,
      finalAmount: Math.round((rate.min + rate.max) / 2),
      status: 'pending',
      vendorId: null,
      adminNote: 'Parcel request raised. Admin will confirm pickup details.',
      createdAt: Store.getOffsetDate(0)
    });

    Store.saveState(state);
    closeModal();
    activeTab = 'bookings';
    showToast(`Parcel request ${newId} raised for Admin approval!`, 'success');
    renderApp();
  };

  // --- Passenger My Bookings View ---
  function renderPassengerBookingsView(user) {
    const mySeats = state.seatBookings.filter(b => b.passengerId === user.id);
    const myParcels = state.parcelBookings.filter(p => p.passengerId === user.id);

    const statusBadge = {
      pending: 'bg-brand-green text-brand-blueDeep border-lime-600',
      approved: 'bg-blue-600 text-white border-blue-700',
      shared_vendor: 'bg-blue-100 text-brand-blueDeep border-blue-300',
      completed: 'bg-brand-blue text-white border-brand-blue',
      delivered: 'bg-brand-blue text-white border-brand-blue',
      in_transit: 'bg-brand-green text-brand-blueDeep border-lime-600',
      rejected: 'bg-rose-100 text-rose-800 border-rose-200'
    };

    return `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">My Trips &amp; Parcels</h1>
            <p class="text-xs text-slate-600">Track live approval status, assigned partner cabs, and parcel updates.</p>
          </div>
          <button type="button" onclick="navigateTo('search')" class="self-start px-4 py-2 rounded-xl btn-bio-electric text-xs font-bold">
            + Book Another Ride
          </button>
        </div>

        <!-- Seat Bookings -->
        <div class="space-y-3">
          <h2 class="font-display font-bold text-base text-brand-blueDeep flex items-center gap-2">
            <i class="fa-solid fa-chair text-brand-blue"></i> Seat Bookings (${mySeats.length})
          </h2>
          ${mySeats.length === 0 ? `<p class="text-xs text-slate-600 p-4 rounded-2xl bg-white border border-blue-200">No seat bookings yet.</p>` : `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              ${mySeats.map(b => {
                const ride = state.rides.find(r => r.id === b.rideId);
                const vendor = b.vendorId ? state.users.find(u => u.id === b.vendorId) : null;
                return `
                  <div class="glass-panel-dark rounded-2xl p-4 space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <span class="text-[11px] font-mono text-slate-600">${escapeHtml(b.id)}</span>
                        <div class="font-display font-bold text-base text-brand-blueDeep">
                          ${ride ? `${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)}` : 'Ride'}
                        </div>
                        <div class="text-xs text-brand-blue font-semibold">
                          ${ride ? `${escapeHtml(Store.formatDateLabel(ride.date))} • ${escapeHtml(Store.formatTime12h(b.preferredTime))}` : ''}
                        </div>
                      </div>
                      <span class="px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase ${statusBadge[b.status] || statusBadge.pending}">
                        ${escapeHtml(b.status.replace('_', ' '))}
                      </span>
                    </div>
                    <div class="flex flex-wrap gap-3 text-xs text-slate-600">
                      <span><strong class="text-slate-900">${b.seats}</strong> Seat${b.seats > 1 ? 's' : ''}</span>
                      <span>•</span>
                      <span>Total: <strong class="text-brand-blue">${Store.formatCurrency(b.totalAmount)}</strong></span>
                      <span>•</span>
                      <span>Payment: <strong class="text-slate-900">${escapeHtml(b.paymentStatus)}</strong> (${escapeHtml(b.paymentMethod)})</span>
                    </div>
                    ${vendor ? `
                      <div class="p-2.5 rounded-xl bg-blue-100/80 border border-blue-300 text-xs text-brand-blueDeep flex items-center justify-between gap-2">
                        <span><i class="fa-solid fa-car-side mr-1.5 text-brand-blue"></i>Partner Cab: <strong>${escapeHtml(vendor.name)}</strong> (${escapeHtml(vendor.vehicleNumber || '')})</span>
                        <a href="tel:${escapeHtml(vendor.phone)}" class="px-2.5 py-1 rounded-lg bg-brand-green text-brand-blueDeep font-bold hover:bg-emerald-300">Call</a>
                      </div>
                    ` : ''}
                    ${b.adminNote ? `
                      <div class="${b.status === 'rejected' ? 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium' : 'text-[11px] text-slate-600 italic'}">
                        <i class="fa-solid ${b.status === 'rejected' ? 'fa-circle-exclamation text-rose-600' : 'fa-comment-dots'} mr-1"></i>${escapeHtml(b.adminNote)}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>

        <!-- Parcel Bookings -->
        <div class="space-y-3">
          <h2 class="font-display font-bold text-base text-brand-blueDeep flex items-center gap-2">
            <i class="fa-solid fa-box-open text-emerald-500"></i> Parcel Bookings (${myParcels.length})
          </h2>
          ${myParcels.length === 0 ? `<p class="text-xs text-slate-600 p-4 rounded-2xl bg-white border border-blue-200">No parcel requests yet.</p>` : `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              ${myParcels.map(p => `
                <div class="glass-panel-dark rounded-2xl p-4 space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <span class="text-[11px] font-mono text-slate-600">${escapeHtml(p.id)}</span>
                      <div class="font-display font-bold text-base text-brand-blueDeep">${escapeHtml(p.source)} → ${escapeHtml(p.destination)}</div>
                      <div class="text-xs text-lime-800 font-semibold">${escapeHtml(p.parcelType)} • ${escapeHtml(p.parcelCategory)}</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase ${statusBadge[p.status] || statusBadge.pending}">
                      ${escapeHtml(p.status.replace('_', ' '))}
                    </span>
                  </div>
                  <div class="text-xs text-slate-600 flex flex-wrap gap-3">
                    <span>Weight: <strong class="text-slate-900">${escapeHtml(p.weightLabel)}</strong></span>
                    <span>•</span>
                    <span>Probable Rate: <strong class="text-lime-900">${Store.formatCurrency(p.probableMin)} – ${Store.formatCurrency(p.probableMax)}</strong></span>
                  </div>
                  <div class="text-xs text-slate-600">Receiver: ${escapeHtml(p.receiverName)} (${escapeHtml(p.receiverPhone)})</div>
                  ${p.adminNote ? `
                    <div class="${p.status === 'rejected' ? 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium' : 'text-[11px] text-slate-600 italic'}">
                      <i class="fa-solid ${p.status === 'rejected' ? 'fa-circle-exclamation text-rose-600' : 'fa-comment-dots'} mr-1"></i>${escapeHtml(p.adminNote)}
                    </div>
                  ` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }

  // --- Passenger Analytics & Cost Savings View ---
  function renderPassengerAnalyticsView(user) {
    const activeTrips = state.seatBookings.filter(b => b.passengerId === user.id && b.status !== 'rejected');
    const completedTrips = activeTrips.filter(b => b.status === 'completed' || b.status === 'approved' || b.status === 'shared_vendor');
    const totalTripsCount = completedTrips.length;
    const totalSeatsBooked = completedTrips.reduce((s, b) => s + Number(b.seats || 0), 0);
    const totalSpentOnSeats = completedTrips.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const baselineCost = totalSeatsBooked * state.backendConfig.alternativeTravelBaselinePerTrip;
    const moneySaved = Math.max(0, baselineCost - totalSpentOnSeats);
    const parcelsSent = state.parcelBookings.filter(p => p.passengerId === user.id && p.status !== 'rejected').length;
    const approxKm = totalTripsCount * 165;
    const co2SavedKg = Math.round(totalTripsCount * 14.5);

    return `
      <div class="space-y-6">
        <div class="rounded-3xl p-6 bg-brand-blue text-white shadow-xl border-b-4 border-brand-green">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span class="bg-brand-green text-brand-blueDeep px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider">
                <i class="fa-solid fa-award mr-1"></i> Smart Commuter Impact
              </span>
              <h1 class="font-display font-black text-2xl sm:text-3xl text-white mt-3">
                You've Saved <span class="text-brand-greenLight">${Store.formatCurrency(moneySaved)}</span> with DailyCab!
              </h1>
              <p class="text-xs sm:text-sm text-sky-50 mt-1">
                Compared to multi-leg public buses + auto transfers or private cabs on the Shrirampur ⇄ Pune corridor.
              </p>
            </div>
            <button type="button" onclick="navigateTo('search')" class="shrink-0 px-5 py-3 rounded-xl btn-cab-green font-black text-xs uppercase tracking-wider">
              Book Next Trip &amp; Save More
            </button>
          </div>
        </div>

        <!-- KPI Grid -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="glass-panel-dark rounded-2xl p-4">
            <div class="text-xs text-slate-600 mb-1">Times Traveled</div>
            <div class="font-display font-black text-2xl text-brand-blueDeep">${totalTripsCount} <span class="text-xs font-semibold text-brand-blue">(${totalSeatsBooked} seats)</span></div>
          </div>
          <div class="glass-panel-dark rounded-2xl p-4">
            <div class="text-xs text-slate-600 mb-1">Total Cost Saved</div>
            <div class="font-display font-black text-2xl text-brand-blue">${Store.formatCurrency(moneySaved)}</div>
          </div>
          <div class="glass-panel-dark rounded-2xl p-4 bg-brand-greenLight/70 border-lime-300">
            <div class="text-xs text-lime-900 mb-1">Parcels Sent</div>
            <div class="font-display font-black text-2xl text-lime-900">${parcelsSent}</div>
          </div>
          <div class="glass-panel-dark rounded-2xl p-4">
            <div class="text-xs text-slate-600 mb-1">Distance &amp; CO₂ Saved</div>
            <div class="font-display font-black text-2xl text-brand-blueDeep">${approxKm} km <span class="text-xs font-semibold text-brand-blue">/ ${co2SavedKg}kg</span></div>
          </div>
        </div>

        <!-- Savings Comparison Bar -->
        <div class="glass-panel-dark rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 class="font-display font-bold text-lg text-brand-blueDeep">Your Travel Spend vs Regular Transport</h2>
          <div class="space-y-3 text-xs">
            <div>
              <div class="flex justify-between mb-1">
                <span class="text-slate-600 font-semibold">Typical Bus + Auto / Private Taxi Cost</span>
                <span class="font-bold text-slate-800">${Store.formatCurrency(baselineCost)}</span>
              </div>
              <div class="h-3 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full bg-slate-400 rounded-full" style="width: 100%"></div>
              </div>
            </div>
            <div>
              <div class="flex justify-between mb-1">
                <span class="text-brand-blue font-semibold">Your DailyCab Total Spend</span>
                <span class="font-bold text-brand-blue">${Store.formatCurrency(totalSpentOnSeats)}</span>
              </div>
              <div class="h-3 rounded-full bg-blue-100 overflow-hidden">
                <div class="h-full bg-brand-green rounded-full" style="width: ${baselineCost > 0 ? Math.min(100, Math.round((totalSpentOnSeats / baselineCost) * 100)) : 0}%"></div>
              </div>
            </div>
          </div>
          <p class="text-xs text-slate-600">
            Keep booking seat-sharing rides on DailyCab to unlock Priority Boarding and zero-fee rescheduling!
          </p>
        </div>
      </div>
    `;
  }

  // =========================================================
  // 4. ADMIN VIEWS & FLOWS
  // =========================================================
  function renderAdminOverviewView() {
    const activeSeatBookings = state.seatBookings.filter(b => b.status !== 'rejected');
    const peopleTransported = activeSeatBookings
      .filter(b => b.status === 'approved' || b.status === 'shared_vendor' || b.status === 'completed')
      .reduce((s, b) => s + Number(b.seats || 0), 0);
    const parcelsTransported = state.parcelBookings
      .filter(p => p.status === 'approved' || p.status === 'in_transit' || p.status === 'delivered').length;
    const seatsSharedWithVendors = activeSeatBookings
      .filter(b => !!b.vendorId)
      .reduce((s, b) => s + Number(b.seats || 0), 0);

    const directSeatRevenue = activeSeatBookings
      .filter(b => !b.vendorId && (b.status === 'approved' || b.status === 'completed'))
      .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const vendorSettlementEarnings = activeSeatBookings
      .filter(b => !!b.vendorId)
      .reduce((s, b) => s + Number(b.vendorSettlementToAdmin || 0), 0);
    const parcelRevenue = state.parcelBookings
      .filter(p => p.status === 'approved' || p.status === 'in_transit' || p.status === 'delivered')
      .reduce((s, p) => s + Number(p.finalAmount || 0), 0);
    const totalAdminEarnings = directSeatRevenue + vendorSettlementEarnings + parcelRevenue;

    const pendingSeatsCount = state.seatBookings.filter(b => b.status === 'pending').length;
    const pendingParcelsCount = state.parcelBookings.filter(p => p.status === 'pending').length;
    const overbookedRides = state.rides
      .map(r => Store.getRideStats(state, r.id))
      .filter(s => s && s.overflowSeats > 0);

    return `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">Admin Command &amp; Analytics</h1>
            <p class="text-xs text-slate-600">Live operational overview of passengers, parcels, vendor sharing, and revenue.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="openSendOfferModal()" class="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold">
              <i class="fa-solid fa-gift mr-1"></i>Send Offer
            </button>
            <button type="button" onclick="navigateTo('rides')" class="px-4 py-2.5 rounded-xl btn-bio-electric text-xs font-bold">
              + Post New Ride
            </button>
            <button type="button" onclick="navigateTo('requests')" class="px-4 py-2.5 rounded-xl btn-cab-green text-xs font-black">
              Review Requests (${pendingSeatsCount + pendingParcelsCount})
            </button>
          </div>
        </div>

        <!-- KPI Grid -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="futuristic-card rounded-2xl p-4">
            <div class="text-xs text-slate-600 mb-1">People Transported</div>
            <div class="font-display font-black text-3xl text-brand-blueDeep">${peopleTransported}</div>
            <div class="text-[11px] text-brand-blue mt-1 font-semibold"><i class="fa-solid fa-users mr-1"></i>Approved &amp; Shared Seats</div>
          </div>
          <div class="futuristic-card rounded-2xl p-4 bg-brand-greenLight/70 border-lime-300">
            <div class="text-xs text-lime-900 mb-1">Parcels Transported</div>
            <div class="font-display font-black text-3xl text-lime-900">${parcelsTransported}</div>
            <div class="text-[11px] text-lime-800 mt-1 font-semibold"><i class="fa-solid fa-box mr-1"></i>Active &amp; Delivered</div>
          </div>
          <div class="futuristic-card rounded-2xl p-4">
            <div class="text-xs text-slate-600 mb-1">Seats Shared w/ Vendors</div>
            <div class="font-display font-black text-3xl text-brand-blue">${seatsSharedWithVendors}</div>
            <div class="text-[11px] text-slate-600 mt-1 font-semibold"><i class="fa-solid fa-handshake mr-1 text-emerald-500"></i>Partner Fleet Overflow</div>
          </div>
          <div class="rounded-2xl p-4 bg-brand-blue text-white shadow-lg border-b-4 border-brand-green">
            <div class="text-xs text-sky-50 mb-1">Total App Earnings</div>
            <div class="font-display font-black text-3xl text-brand-greenLight">${Store.formatCurrency(totalAdminEarnings)}</div>
            <div class="text-[11px] text-sky-50 mt-1">Direct + Parcels + Vendor Share</div>
          </div>
        </div>

        <!-- Overflow Alerts & Revenue Breakdown -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-7 glass-panel-dark rounded-3xl p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-lg text-brand-blueDeep">Overflow Rides Ready for Vendor Share</h2>
              <span class="text-xs text-lime-900 bg-emerald-100 px-2.5 py-1 rounded-full font-bold">${overbookedRides.length} Ride(s)</span>
            </div>

            ${overbookedRides.length === 0 ? `
              <p class="text-xs text-slate-600">No rides currently exceed capacity.</p>
            ` : overbookedRides.map(s => `
              <div class="p-4 rounded-2xl bg-brand-greenLight border border-lime-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div class="font-bold text-sm text-brand-blueDeep">${escapeHtml(s.ride.source)} → ${escapeHtml(s.ride.destination)}</div>
                  <div class="text-xs text-slate-600">${escapeHtml(Store.formatDateLabel(s.ride.date))} • ${escapeHtml(Store.formatTime12h(s.ride.departureTime))} • ${escapeHtml(s.ride.vehicleName)}</div>
                  <div class="text-xs text-lime-900 font-bold mt-1">
                    ${s.totalRequestedSeats} seats requested on ${s.ride.capacity}-seat cab (+${s.overflowSeats} extra seats!)
                  </div>
                </div>
                <button type="button" onclick="adminRequestFilter='pending'; navigateTo('requests')"
                  class="shrink-0 px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
                  Assign to Vendor
                </button>
              </div>
            `).join('')}
          </div>

          <div class="lg:col-span-5 glass-panel-dark rounded-3xl p-5 space-y-4">
            <h2 class="font-display font-bold text-lg text-brand-blueDeep">Earnings Breakdown</h2>
            <div class="space-y-3 text-xs">
              <div class="flex justify-between p-3 rounded-xl bg-blue-50">
                <span class="text-slate-700 font-medium">Direct Cab Seat Revenue</span>
                <span class="font-bold text-brand-blue">${Store.formatCurrency(directSeatRevenue)}</span>
              </div>
              <div class="flex justify-between p-3 rounded-xl bg-emerald-50">
                <span class="text-slate-700 font-medium">Parcel Transit Revenue</span>
                <span class="font-bold text-lime-900">${Store.formatCurrency(parcelRevenue)}</span>
              </div>
              <div class="flex justify-between p-3 rounded-xl bg-blue-50">
                <span class="text-slate-700 font-medium">Vendor Shared Settlements</span>
                <span class="font-bold text-brand-blueDeep">${Store.formatCurrency(vendorSettlementEarnings)}</span>
              </div>
              <div class="flex justify-between p-3.5 rounded-xl bg-brand-blue text-white border-b-2 border-brand-green">
                <span class="font-bold">Net Application Earnings</span>
                <span class="font-display font-black text-base text-brand-greenLight">${Store.formatCurrency(totalAdminEarnings)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- Admin Post & Manage Rides View ---
  let adminDraftViaPoints = [];
  let adminDraftPickupSpots = [];
  let adminDraftDropSpots = [];
  let adminCustomPickupSpots = [];
  let adminCustomDropSpots = [];
  let adminDraftSpotsSeeded = false;

  function formatRideSpotLabel(city, spot, isPrimaryCity = false) {
    const cleanCity = String(city || '').trim();
    const cleanSpot = String(spot || '').trim();
    if (!cleanSpot) return '';
    if (isPrimaryCity || !cleanCity) return cleanSpot;
    return cleanSpot.toLowerCase().includes(cleanCity.toLowerCase()) ? cleanSpot : `${cleanCity} — ${cleanSpot}`;
  }

  function getSpotsListForCityRaw(city) {
    const rp = (state.backendConfig && state.backendConfig.routePoints) || {};
    const q = String(city || '').trim().toLowerCase();
    if (!q) return [];
    const exactKey = Object.keys(rp).find(k => k.toLowerCase() === q);
    if (exactKey && Array.isArray(rp[exactKey]) && rp[exactKey].length > 0) {
      return rp[exactKey];
    }
    const clean = String(city || '').trim();
    return [`${clean} Bus Stand`, `${clean} Highway Bypass`];
  }

  function getMergedDraftViaCities() {
    const customRaw = (document.getElementById('adm-ride-via-custom')?.value || '').trim();
    const customList = customRaw ? customRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
    const combined = [...adminDraftViaPoints];
    customList.forEach(c => {
      if (!combined.some(x => x.toLowerCase() === c.toLowerCase())) combined.push(c);
    });
    return combined;
  }

  function getCandidateSpotsForDraft(mode, srcOverride, dstOverride) {
    const src = String(srcOverride !== undefined ? srcOverride : (document.getElementById('adm-ride-src')?.value || 'Shrirampur')).trim();
    const dst = String(dstOverride !== undefined ? dstOverride : (document.getElementById('adm-ride-dst')?.value || 'Pune (Shivajinagar)')).trim();
    const primaryCity = mode === 'pickup' ? src : dst;
    const viaCities = getMergedDraftViaCities();
    const candidates = [];

    const pushUnique = (label, groupCity) => {
      if (!label || candidates.some(item => item.label.toLowerCase() === label.toLowerCase())) return;
      candidates.push({ label, city: groupCity });
    };

    getSpotsListForCityRaw(primaryCity).forEach(pt => pushUnique(formatRideSpotLabel(primaryCity, pt, true), primaryCity));
    viaCities.forEach(vCity => {
      getSpotsListForCityRaw(vCity).forEach(pt => pushUnique(formatRideSpotLabel(vCity, pt, false), vCity));
    });
    const customList = mode === 'pickup' ? adminCustomPickupSpots : adminCustomDropSpots;
    customList.forEach(pt => pushUnique(pt, 'Custom'));
    return candidates;
  }

  function ensureDraftSpotsSeeded(defaultSrc, defaultDst) {
    if (adminDraftSpotsSeeded) return;
    adminDraftPickupSpots = getCandidateSpotsForDraft('pickup', defaultSrc, defaultDst).map(c => c.label);
    adminDraftDropSpots = getCandidateSpotsForDraft('drop', defaultSrc, defaultDst).map(c => c.label);
    adminDraftSpotsSeeded = true;
  }

  function renderDraftSpotChipsHtml(mode) {
    const candidates = getCandidateSpotsForDraft(mode);
    const selected = mode === 'pickup' ? adminDraftPickupSpots : adminDraftDropSpots;
    if (!candidates.length) {
      return '<span class="text-[11px] text-slate-500">Enter a city above to choose pickup/drop spots.</span>';
    }
    return candidates.map(({ label }) => {
      const active = selected.includes(label);
      return `
        <button type="button" onclick="toggleAdminRideSpot('${mode}', '${escapeHtml(label)}')"
          class="${active
            ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue shadow-sm transition inline-flex items-center gap-1'
            : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white hover:bg-blue-50 text-slate-600 border border-blue-200 transition inline-flex items-center gap-1'}">
          <i class="fa-solid ${active ? 'fa-check' : 'fa-plus'} text-[9px]"></i>
          <span>${escapeHtml(label)}</span>
        </button>
      `;
    }).join('');
  }

  function refreshDraftSpotContainers() {
    const pWrap = document.getElementById('adm-pickup-spots-wrap');
    const pCnt = document.getElementById('adm-pickup-spots-count');
    const dWrap = document.getElementById('adm-drop-spots-wrap');
    const dCnt = document.getElementById('adm-drop-spots-count');
    if (pWrap) pWrap.innerHTML = renderDraftSpotChipsHtml('pickup');
    if (pCnt) pCnt.textContent = `${adminDraftPickupSpots.length} selected`;
    if (dWrap) dWrap.innerHTML = renderDraftSpotChipsHtml('drop');
    if (dCnt) dCnt.textContent = `${adminDraftDropSpots.length} selected`;
  }

  window.toggleAdminRideSpot = function (mode, label) {
    const arr = mode === 'pickup' ? adminDraftPickupSpots : adminDraftDropSpots;
    const idx = arr.indexOf(label);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(label);
    refreshDraftSpotContainers();
  };

  window.setAllAdminRideSpots = function (mode, selectAll) {
    const candidates = getCandidateSpotsForDraft(mode).map(c => c.label);
    if (mode === 'pickup') {
      adminDraftPickupSpots = selectAll ? candidates : [];
    } else {
      adminDraftDropSpots = selectAll ? candidates : [];
    }
    refreshDraftSpotContainers();
  };

  window.addAdminCustomSpot = function (mode) {
    const input = document.getElementById(mode === 'pickup' ? 'adm-custom-pickup-spot' : 'adm-custom-drop-spot');
    const val = (input?.value || '').trim();
    if (!val) return;
    if (mode === 'pickup') {
      if (!adminCustomPickupSpots.includes(val)) adminCustomPickupSpots.push(val);
      if (!adminDraftPickupSpots.includes(val)) adminDraftPickupSpots.push(val);
    } else {
      if (!adminCustomDropSpots.includes(val)) adminCustomDropSpots.push(val);
      if (!adminDraftDropSpots.includes(val)) adminDraftDropSpots.push(val);
    }
    if (input) input.value = '';
    refreshDraftSpotContainers();
  };

  window.addAdminViaCityFromSelect = function (selectEl) {
    const city = (selectEl?.value || '').trim();
    if (!city) return;
    if (!adminDraftViaPoints.some(x => x.toLowerCase() === city.toLowerCase())) {
      adminDraftViaPoints.push(city);
      // Auto-include predefined spots for this newly added intermediate city
      getSpotsListForCityRaw(city).forEach(pt => {
        const lbl = formatRideSpotLabel(city, pt, false);
        if (lbl && !adminDraftPickupSpots.includes(lbl)) adminDraftPickupSpots.push(lbl);
        if (lbl && !adminDraftDropSpots.includes(lbl)) adminDraftDropSpots.push(lbl);
      });
    }
    if (selectEl) selectEl.value = '';
    syncAdminViaUi();
  };

  function syncAdminViaUi() {
    document.querySelectorAll('[data-via-chip]').forEach(btn => {
      const c = btn.getAttribute('data-via-chip');
      const active = adminDraftViaPoints.includes(c);
      btn.className = active
        ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue shadow-sm transition'
        : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-50 hover:bg-blue-50 text-slate-700 border border-blue-200 transition';
    });
    const selectedChipsEl = document.getElementById('adm-selected-via-chips');
    if (selectedChipsEl) {
      selectedChipsEl.innerHTML = adminDraftViaPoints.length
        ? adminDraftViaPoints.map((c, idx) => `
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-greenLight border border-emerald-300 text-lime-900 text-[11px] font-bold">
              <span>${idx + 1}. ${escapeHtml(c)}</span>
              <button type="button" onclick="toggleAdminViaPoint('${escapeHtml(c)}')" class="hover:text-rose-700 ml-0.5">&times;</button>
            </span>
          `).join('')
        : '<span class="text-[11px] text-slate-500">No intermediate cities added yet.</span>';
    }
    updateAdminViaPreview();
    refreshDraftSpotContainers();
  }

  window.updateAdminViaPreview = function () {
    const src = (document.getElementById('adm-ride-src')?.value || 'Source').trim();
    const dst = (document.getElementById('adm-ride-dst')?.value || 'Destination').trim();
    const combined = getMergedDraftViaCities();
    const prevEl = document.getElementById('adm-via-route-preview');
    if (prevEl) {
      prevEl.textContent = [src, ...combined, dst].filter(Boolean).join(' → ');
    }
  };

  window.toggleAdminViaPoint = function (city) {
    const idx = adminDraftViaPoints.indexOf(city);
    if (idx >= 0) {
      adminDraftViaPoints.splice(idx, 1);
      const cityPrefix = `${city.toLowerCase()} —`;
      adminDraftPickupSpots = adminDraftPickupSpots.filter(s => !s.toLowerCase().startsWith(cityPrefix));
      adminDraftDropSpots = adminDraftDropSpots.filter(s => !s.toLowerCase().startsWith(cityPrefix));
    } else {
      adminDraftViaPoints.push(city);
      getSpotsListForCityRaw(city).forEach(pt => {
        const lbl = formatRideSpotLabel(city, pt, false);
        if (lbl && !adminDraftPickupSpots.includes(lbl)) adminDraftPickupSpots.push(lbl);
        if (lbl && !adminDraftDropSpots.includes(lbl)) adminDraftDropSpots.push(lbl);
      });
    }
    syncAdminViaUi();
  };

  window.refreshAdminRidePoints = function (which = 'both') {
    if (which === 'both' || which === 'pickup') {
      const src = document.getElementById('adm-ride-src')?.value || '';
      const pickupSel = document.getElementById('adm-ride-pickup');
      const pts = getRoutePointsForCity(src);
      if (pickupSel) {
        pickupSel.innerHTML = pts.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
      }
      pts.forEach(pt => {
        if (pt && !adminDraftPickupSpots.includes(pt)) adminDraftPickupSpots.push(pt);
      });
    }
    if (which === 'both' || which === 'drop') {
      const dst = document.getElementById('adm-ride-dst')?.value || '';
      const dropSel = document.getElementById('adm-ride-drop');
      const pts = getRoutePointsForCity(dst);
      if (dropSel) {
        dropSel.innerHTML = pts.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
      }
      pts.forEach(pt => {
        if (pt && !adminDraftDropSpots.includes(pt)) adminDraftDropSpots.push(pt);
      });
    }
    updateAdminViaPreview();
    refreshDraftSpotContainers();
  };

  function renderAdminRidesView() {
    const sortedRides = [...state.rides].sort((a, b) => (b.date + b.departureTime).localeCompare(a.date + a.departureTime));
    const defaultSrc = 'Shrirampur';
    const defaultDst = 'Pune (Shivajinagar)';
    const srcPoints = getRoutePointsForCity(defaultSrc);
    const dstPoints = getRoutePointsForCity(defaultDst);
    ensureDraftSpotsSeeded(defaultSrc, defaultDst);

    return `
      <div class="space-y-6">
        ${getCityDatalistHtml()}

        <!-- Post Ride Form -->
        <div class="futuristic-card rounded-3xl p-5 sm:p-6">
          <h1 class="font-display font-black text-2xl text-brand-blueDeep mb-1">Post a New Ride</h1>
          <p class="text-xs text-slate-600 mb-5">Set date, time, source &amp; destination, predefined pickup/drop points, capacity, and seat pricing.</p>

          <form onsubmit="handleAdminCreateRide(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Available Date</label>
              <input id="adm-ride-date" type="date" required value="${Store.getOffsetDate(1)}"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Departure Time</label>
              <input id="adm-ride-time" type="time" required value="07:00"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Vehicle Name</label>
              <input id="adm-ride-vehicle" type="text" required placeholder="e.g. Maruti Ertiga AC" list="vehicle-presets"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              <datalist id="vehicle-presets">
                <option value="Maruti Ertiga AC">
                <option value="Toyota Innova Crysta">
                <option value="Swift Dzire AC">
                <option value="Tempo Traveller 12-Seater">
              </datalist>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Source (Starting City)</label>
              <input id="adm-ride-src" list="dailycab-cities" type="text" required value="${escapeHtml(defaultSrc)}" placeholder="e.g. Shrirampur"
                oninput="refreshAdminRidePoints('pickup')" onchange="refreshAdminRidePoints('pickup')"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Source Pickup Point (From DB)</label>
              <select id="adm-ride-pickup" required class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${srcPoints.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Seat Capacity</label>
                <input id="adm-ride-cap" type="number" min="1" max="30" required value="6"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Price / Seat (₹)</label>
                <input id="adm-ride-price" type="number" min="50" required value="550"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Destination (Ending City)</label>
              <input id="adm-ride-dst" list="dailycab-cities" type="text" required value="${escapeHtml(defaultDst)}" placeholder="e.g. Pune (Shivajinagar)"
                oninput="refreshAdminRidePoints('drop')" onchange="refreshAdminRidePoints('drop')"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Destination Drop Point (From DB)</label>
              <select id="adm-ride-drop" required class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                ${dstPoints.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Route Notes (Optional)</label>
              <input id="adm-ride-notes" type="text" placeholder="e.g. Via Sangamner & Alephata Highway"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>

            <!-- Via Points (Cities on the Way) -->
            <div class="sm:col-span-2 lg:col-span-3 p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <label class="block text-xs font-bold text-brand-blueDeep">
                  <i class="fa-solid fa-road text-brand-blue mr-1"></i>Cities Coming on Our Way (Via Cities)
                </label>
                <span id="adm-via-route-preview" class="text-[11px] font-bold text-brand-blue">
                  ${escapeHtml([defaultSrc, ...adminDraftViaPoints, defaultDst].join(' → '))}
                </span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${(state.backendConfig.popularCities || []).map(c => {
                  const active = adminDraftViaPoints.includes(c);
                  return `
                    <button type="button" data-via-chip="${escapeHtml(c)}" onclick="toggleAdminViaPoint('${escapeHtml(c)}')"
                      class="${active
                        ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-blue text-white border border-brand-blue shadow-sm transition'
                        : 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white hover:bg-blue-50 text-slate-700 border border-blue-200 transition'}">
                      ${escapeHtml(c)}
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select id="adm-via-city-select" onchange="addAdminViaCityFromSelect(this)"
                  class="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
                  ${renderMaharashtraCityOptions('', '+ Add any Maharashtra city on the way...')}
                </select>
                <input id="adm-ride-via-custom" type="text" oninput="updateAdminViaPreview(); refreshDraftSpotContainers();"
                  placeholder="Or custom stops (comma-separated, e.g. Loni, Shirur)"
                  class="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900 placeholder-slate-400">
              </div>

              <div id="adm-selected-via-chips" class="flex flex-wrap items-center gap-1.5">
                ${adminDraftViaPoints.length
                  ? adminDraftViaPoints.map((c, idx) => `
                      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-greenLight border border-emerald-300 text-lime-900 text-[11px] font-bold">
                        <span>${idx + 1}. ${escapeHtml(c)}</span>
                        <button type="button" onclick="toggleAdminViaPoint('${escapeHtml(c)}')" class="hover:text-rose-700 ml-0.5">&times;</button>
                      </span>
                    `).join('')
                  : '<span class="text-[11px] text-slate-500">No intermediate cities added yet.</span>'}
              </div>
            </div>

            <!-- Pickup & Drop Spots Considered for This Ride -->
            <div class="sm:col-span-2 lg:col-span-3 p-4 rounded-2xl bg-slate-50 border border-blue-200 space-y-3">
              <div>
                <div class="text-xs font-bold text-brand-blueDeep">
                  <i class="fa-solid fa-location-dot text-emerald-600 mr-1"></i>Pickup &amp; Drop Spots Considered for This Ride
                </div>
                <p class="text-[11px] text-slate-600">Select which spots from Source, Via cities, and Destination passengers can pick during booking.</p>
              </div>

              <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <!-- Pickup Spots -->
                <div class="p-3 rounded-xl bg-white border border-blue-200 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-brand-blue">Pickup Spots <span id="adm-pickup-spots-count" class="text-[11px] font-semibold text-slate-500">(${adminDraftPickupSpots.length} selected)</span></span>
                    <div class="flex items-center gap-2 text-[11px] font-bold">
                      <button type="button" onclick="setAllAdminRideSpots('pickup', true)" class="text-brand-blue hover:underline">All</button>
                      <button type="button" onclick="setAllAdminRideSpots('pickup', false)" class="text-slate-500 hover:underline">Clear</button>
                    </div>
                  </div>
                  <div id="adm-pickup-spots-wrap" class="flex flex-wrap gap-1.5">
                    ${renderDraftSpotChipsHtml('pickup')}
                  </div>
                  <div class="flex gap-1.5 pt-1">
                    <input id="adm-custom-pickup-spot" type="text" placeholder="Add custom pickup spot..."
                      onkeydown="if (event.key === 'Enter') { event.preventDefault(); addAdminCustomSpot('pickup'); }"
                      class="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-blue-200 text-xs text-slate-900">
                    <button type="button" onclick="addAdminCustomSpot('pickup')"
                      class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue">Add</button>
                  </div>
                </div>

                <!-- Drop Spots -->
                <div class="p-3 rounded-xl bg-white border border-blue-200 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-lime-900">Drop Spots <span id="adm-drop-spots-count" class="text-[11px] font-semibold text-slate-500">(${adminDraftDropSpots.length} selected)</span></span>
                    <div class="flex items-center gap-2 text-[11px] font-bold">
                      <button type="button" onclick="setAllAdminRideSpots('drop', true)" class="text-brand-blue hover:underline">All</button>
                      <button type="button" onclick="setAllAdminRideSpots('drop', false)" class="text-slate-500 hover:underline">Clear</button>
                    </div>
                  </div>
                  <div id="adm-drop-spots-wrap" class="flex flex-wrap gap-1.5">
                    ${renderDraftSpotChipsHtml('drop')}
                  </div>
                  <div class="flex gap-1.5 pt-1">
                    <input id="adm-custom-drop-spot" type="text" placeholder="Add custom drop spot..."
                      onkeydown="if (event.key === 'Enter') { event.preventDefault(); addAdminCustomSpot('drop'); }"
                      class="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-blue-200 text-xs text-slate-900">
                    <button type="button" onclick="addAdminCustomSpot('drop')"
                      class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue">Add</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="sm:col-span-2 lg:col-span-3 flex items-center justify-between gap-3 pt-1">
              <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input id="adm-ride-parcel" type="checkbox" checked class="accent-blue-600 w-4 h-4">
                Accept Parcels
              </label>
              <button type="submit" class="px-5 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
                <i class="fa-solid fa-plus mr-1 text-brand-greenLight"></i> Publish Ride
              </button>
            </div>
          </form>
        </div>

        <!-- Existing Rides List -->
        <div class="space-y-3">
          <h2 class="font-display font-bold text-lg text-brand-blueDeep">Posted Rides (${sortedRides.length})</h2>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            ${sortedRides.map(ride => {
              const s = Store.getRideStats(state, ride.id);
              const pct = Math.min(100, Math.round((s.totalRequestedSeats / ride.capacity) * 100));
              return `
                <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="text-xs text-brand-blue font-semibold">
                        ${escapeHtml(Store.formatDateLabel(ride.date))} • ${escapeHtml(Store.formatTime12h(ride.departureTime))}
                      </div>
                      <div class="font-display font-bold text-base text-brand-blueDeep">${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)}</div>
                      ${Array.isArray(ride.viaPoints) && ride.viaPoints.length > 0 ? `
                        <div class="text-[11px] font-semibold text-brand-blue mt-0.5">
                          <i class="fa-solid fa-road mr-1"></i>Via: ${escapeHtml(ride.viaPoints.join(' → '))}
                        </div>
                      ` : ''}
                      ${ride.pickupPoint || ride.dropPoint ? `
                        <div class="text-[11px] font-semibold text-emerald-800 mt-0.5">
                          <i class="fa-solid fa-location-dot mr-1"></i>${escapeHtml(ride.pickupPoint || ride.source)} → ${escapeHtml(ride.dropPoint || ride.destination)}
                        </div>
                      ` : ''}
                      ${(Array.isArray(ride.pickupSpots) && ride.pickupSpots.length > 0) || (Array.isArray(ride.dropSpots) && ride.dropSpots.length > 0) ? `
                        <div class="text-[11px] text-slate-600 mt-0.5 space-y-0.5">
                          ${Array.isArray(ride.pickupSpots) && ride.pickupSpots.length > 0 ? `<div><strong>Pickup spots (${ride.pickupSpots.length}):</strong> ${escapeHtml(ride.pickupSpots.join(', '))}</div>` : ''}
                          ${Array.isArray(ride.dropSpots) && ride.dropSpots.length > 0 ? `<div><strong>Drop spots (${ride.dropSpots.length}):</strong> ${escapeHtml(ride.dropSpots.join(', '))}</div>` : ''}
                        </div>
                      ` : ''}
                      <div class="text-xs text-slate-600">${escapeHtml(ride.vehicleName)} • ${ride.capacity} Seats • ${Store.formatCurrency(ride.pricePerSeat)}/seat</div>
                    </div>
                    <button type="button" onclick="handleAdminDeleteRide('${ride.id}')" title="Delete Ride"
                      class="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center text-xs">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>

                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <span class="text-slate-600">Requested: <strong class="text-brand-blueDeep">${s.totalRequestedSeats}</strong> / ${ride.capacity} Capacity</span>
                      ${s.overflowSeats > 0
                        ? `<span class="text-lime-900 bg-emerald-100 px-2 py-0.5 rounded-full font-bold">+${s.overflowSeats} Overflow (Share w/ Vendor)</span>`
                        : `<span class="text-brand-blue font-semibold">${s.remainingPrimarySeats} open</span>`}
                    </div>
                    <div class="h-2 rounded-full bg-blue-100 overflow-hidden">
                      <div class="h-full ${s.overflowSeats > 0 ? 'bg-brand-greenDark' : 'bg-brand-blue'}" style="width: ${pct}%"></div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  window.handleAdminCreateRide = function (e) {
    e.preventDefault();
    const user = getCurrentUser();
    const viaPoints = getMergedDraftViaCities();
    const primaryPickup = document.getElementById('adm-ride-pickup')?.value || '';
    const primaryDrop = document.getElementById('adm-ride-drop')?.value || '';
    const pickupSpots = [...adminDraftPickupSpots];
    if (primaryPickup && !pickupSpots.includes(primaryPickup)) pickupSpots.unshift(primaryPickup);
    const dropSpots = [...adminDraftDropSpots];
    if (primaryDrop && !dropSpots.includes(primaryDrop)) dropSpots.unshift(primaryDrop);

    const newRide = {
      id: Store.generateId('ride'),
      adminId: user.id,
      date: document.getElementById('adm-ride-date').value,
      departureTime: document.getElementById('adm-ride-time').value,
      source: document.getElementById('adm-ride-src').value.trim(),
      destination: document.getElementById('adm-ride-dst').value.trim(),
      pickupPoint: primaryPickup || pickupSpots[0] || '',
      dropPoint: primaryDrop || dropSpots[0] || '',
      viaPoints,
      pickupSpots,
      dropSpots,
      vehicleName: document.getElementById('adm-ride-vehicle').value.trim(),
      capacity: Math.max(1, Number(document.getElementById('adm-ride-cap').value || 4)),
      pricePerSeat: Math.max(50, Number(document.getElementById('adm-ride-price').value || 550)),
      parcelEnabled: document.getElementById('adm-ride-parcel').checked,
      notes: document.getElementById('adm-ride-notes').value.trim()
    };
    state.rides.unshift(newRide);
    adminDraftViaPoints = [];
    adminDraftPickupSpots = [];
    adminDraftDropSpots = [];
    adminCustomPickupSpots = [];
    adminCustomDropSpots = [];
    adminDraftSpotsSeeded = false;
    showToast(`Ride ${newRide.source} → ${newRide.destination} published!`, 'success');
    saveAndRender();
  };

  window.handleAdminDeleteRide = function (rideId) {
    state.rides = state.rides.filter(r => r.id !== rideId);
    showToast('Ride removed.', 'info');
    saveAndRender();
  };

  // --- Admin Booking Requests & Vendor Sharing View ---
  function renderAdminRequestsView() {
    const filters = [
      { id: 'all', label: 'All Requests' },
      { id: 'pending', label: 'Pending / Overflow' },
      { id: 'approved', label: 'Approved' },
      { id: 'shared_vendor', label: 'Shared w/ Vendor' },
      { id: 'parcels', label: 'Parcels' }
    ];

    const showSeats = adminRequestFilter !== 'parcels';
    const showParcels = adminRequestFilter === 'all' || adminRequestFilter === 'parcels' || adminRequestFilter === 'pending';

    const filteredSeats = state.seatBookings.filter(b => {
      if (adminRequestFilter === 'all') return true;
      return b.status === adminRequestFilter;
    });

    const filteredParcels = state.parcelBookings.filter(p => {
      if (adminRequestFilter === 'parcels' || adminRequestFilter === 'all') return true;
      if (adminRequestFilter === 'pending') return p.status === 'pending';
      return false;
    });

    return `
      <div class="space-y-6">
        <div>
          <h1 class="font-display font-black text-2xl text-brand-blueDeep">Booking Requests &amp; Vendor Sharing</h1>
          <p class="text-xs text-slate-600">Contact passengers to clarify details, approve/reject, or share overflow bookings with Vendors.</p>
        </div>

        <!-- Filter Pills -->
        <div class="flex flex-wrap gap-2">
          ${filters.map(f => `
            <button type="button" onclick="adminRequestFilter='${f.id}'; renderApp();"
              class="px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                adminRequestFilter === f.id
                  ? 'bg-brand-blue text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:text-brand-blue border border-blue-200'
              }">
              ${escapeHtml(f.label)}
            </button>
          `).join('')}
        </div>

        ${showSeats ? `
          <div class="space-y-3">
            <h2 class="font-display font-bold text-base text-brand-blueDeep">Seat Requests (${filteredSeats.length})</h2>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              ${filteredSeats.map(b => renderAdminSeatRequestCard(b)).join('')}
            </div>
          </div>
        ` : ''}

        ${showParcels ? `
          <div class="space-y-3">
            <h2 class="font-display font-bold text-base text-brand-blueDeep">Parcel Requests (${filteredParcels.length})</h2>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              ${filteredParcels.map(p => renderAdminParcelRequestCard(p)).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderAdminSeatRequestCard(b) {
    const ride = state.rides.find(r => r.id === b.rideId);
    const stats = ride ? Store.getRideStats(state, ride.id) : null;
    const isOverflow = stats && stats.overflowSeats > 0 && b.status === 'pending';
    const vendor = b.vendorId ? state.users.find(u => u.id === b.vendorId) : null;
    const waText = encodeURIComponent(`Hello ${b.passengerName}, regarding your DailyCab booking ${b.id} (${b.seats} seat(s) on ${ride ? ride.source + ' to ' + ride.destination : ''}). Could you please confirm your exact pickup point?`);

    return `
      <div class="glass-panel-dark rounded-2xl p-4 space-y-3 ${isOverflow ? 'border-2 border-emerald-400' : ''}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-[11px] font-mono text-slate-600">${escapeHtml(b.id)}</span>
              ${isOverflow ? `<span class="px-2 py-0.5 rounded-full bg-brand-green text-brand-blueDeep text-[10px] font-black uppercase">Overflow (+${stats.overflowSeats})</span>` : ''}
            </div>
            <div class="font-display font-bold text-base text-brand-blueDeep mt-0.5">${escapeHtml(b.passengerName)} • ${b.seats} Seat${b.seats > 1 ? 's' : ''}</div>
            <div class="text-xs text-brand-blue font-semibold">${ride ? `${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)} (${escapeHtml(Store.formatDateLabel(ride.date))})` : 'Ride Removed'}</div>
            <div class="text-xs text-slate-600 mt-0.5">Pickup: ${escapeHtml(b.pickupPoint)} → ${escapeHtml(b.dropPoint)} • ${Store.formatCurrency(b.totalAmount)} (${escapeHtml(b.paymentStatus)})</div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-brand-blueDeep border border-blue-200">${escapeHtml(b.status.replace('_', ' '))}</span>
        </div>

        <!-- Contact Passenger -->
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <a href="tel:${escapeHtml(b.passengerPhone)}" class="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-brand-blue font-bold hover:bg-blue-100">
            <i class="fa-solid fa-phone mr-1"></i>Call ${escapeHtml(b.passengerPhone)}
          </a>
          <a href="https://wa.me/91${escapeHtml(b.passengerPhone.replace(/\D/g, '').slice(-10))}?text=${waText}" target="_blank"
            class="px-3 py-1.5 rounded-lg bg-brand-greenLight border border-lime-300 text-lime-900 font-bold hover:bg-emerald-100">
            <i class="fa-brands fa-whatsapp mr-1"></i>Clarify on WhatsApp
          </a>
        </div>

        ${vendor ? `
          <div class="p-2.5 rounded-xl bg-blue-100/80 border border-blue-300 text-xs text-brand-blueDeep">
            Shared with Vendor: <strong>${escapeHtml(vendor.name)}</strong> (${escapeHtml(vendor.vehicleName || '')}) • Status: <strong class="uppercase">${escapeHtml(b.vendorStatus || 'assigned')}</strong> • Settlement: <strong>${Store.formatCurrency(b.vendorSettlementToAdmin)}</strong>
          </div>
        ` : ''}

        ${b.status === 'rejected' && b.adminNote ? `
          <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <i class="fa-solid fa-circle-exclamation mr-1 text-rose-600"></i><strong>${escapeHtml(b.adminNote)}</strong>
          </div>
        ` : ''}

        <!-- Admin Decision Actions -->
        <div class="flex flex-wrap gap-2 pt-2 border-t border-blue-200">
          ${b.status !== 'approved' && b.status !== 'completed' ? `
            <button type="button" onclick="adminUpdateSeatStatus('${b.id}', 'approved')"
              class="px-3 py-1.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white text-xs font-bold">
              <i class="fa-solid fa-check mr-1 text-brand-greenLight"></i>Approve
            </button>
          ` : ''}
          <button type="button" onclick="openShareToVendorModal('${b.id}')"
            class="px-3 py-1.5 rounded-xl btn-cab-green text-xs font-black">
            <i class="fa-solid fa-share-nodes mr-1"></i>${vendor ? 'Reassign Vendor' : 'Share to Vendor'}
          </button>
          ${b.status !== 'rejected' ? `
            <button type="button" onclick="openRejectModal('seat', '${b.id}')"
              class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold">
              <i class="fa-solid fa-xmark mr-1"></i>Reject
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  window.adminUpdateSeatStatus = function (bookingId, newStatus, rejectionNote = '') {
    if (newStatus === 'rejected' && !String(rejectionNote || '').trim()) {
      openRejectModal('seat', bookingId);
      return;
    }
    const bk = state.seatBookings.find(b => b.id === bookingId);
    if (!bk) return;
    bk.status = newStatus;
    if (newStatus === 'approved') {
      bk.vendorId = null;
      bk.vendorStatus = null;
      bk.adminNote = 'Approved by Admin after passenger clarification.';
    } else if (newStatus === 'rejected') {
      bk.adminNote = String(rejectionNote).trim();
    }
    showToast(`Booking ${bookingId} marked as ${newStatus}.`, 'success');
    saveAndRender();
  };

  // --- Admin Share Booking with Vendor Modal ---
  window.openShareToVendorModal = function (bookingId) {
    const bk = state.seatBookings.find(b => b.id === bookingId);
    if (!bk) return;
    const ride = state.rides.find(r => r.id === bk.rideId);
    const vendors = state.users.filter(u => u.role === 'vendor');
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-lime-800">Vendor Dispatch &amp; Overflow Transfer</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">Share Booking ${escapeHtml(bk.id)} (${bk.seats} Seats)</h3>
          <p class="text-xs text-slate-600">${ride ? `${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)} on ${escapeHtml(Store.formatDateLabel(ride.date))}` : ''}</p>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit="confirmShareToVendor(event, '${bk.id}')" class="space-y-4">
        <div class="space-y-2">
          <label class="block text-xs font-semibold text-slate-700">1. Contact &amp; Confirm Vendor Availability</label>
          ${vendors.map((v, idx) => {
            const isAvail = ride && Array.isArray(v.availableDates) ? v.availableDates.includes(ride.date) : true;
            return `
              <div class="p-3 rounded-xl bg-slate-50 border border-blue-200 flex items-center justify-between gap-2">
                <label class="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input type="radio" name="share-vendor-id" value="${v.id}" ${idx === 0 ? 'checked' : ''} class="mt-1 accent-blue-600">
                  <div>
                    <div class="text-xs font-bold text-brand-blueDeep">${escapeHtml(v.name)}</div>
                    <div class="text-[11px] text-slate-600">${escapeHtml(v.vehicleName || 'Cab')} • ${escapeHtml(v.vehicleNumber || '')}</div>
                    <span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${isAvail ? 'bg-blue-100 text-brand-blue' : 'bg-slate-200 text-slate-600'}">
                      ${isAvail ? 'Available on Ride Date' : 'Check Availability'}
                    </span>
                  </div>
                </label>
                <a href="tel:${escapeHtml(v.phone)}" class="px-2.5 py-1.5 rounded-lg bg-brand-greenLight text-lime-900 border border-emerald-300 text-xs font-bold hover:bg-emerald-200 shrink-0">
                  <i class="fa-solid fa-phone mr-1"></i>Call
                </a>
              </div>
            `;
          }).join('')}
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">2. Admin Settlement Fee per Seat (₹ paid by Vendor to Admin)</label>
          <input id="share-seat-fee" type="number" min="0" value="120" required
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
          <p class="text-[11px] text-slate-600 mt-1">Passenger fare: ${Store.formatCurrency(bk.totalAmount)} total. Vendor keeps fare minus Admin settlement.</p>
        </div>

        <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
          Confirm Availability &amp; Pass Booking to Vendor
        </button>
      </form>
    `;
  };

  window.confirmShareToVendor = function (e, bookingId) {
    e.preventDefault();
    const vendorId = document.querySelector('input[name="share-vendor-id"]:checked')?.value;
    const feePerSeat = Number(document.getElementById('share-seat-fee').value || 0);
    const bk = state.seatBookings.find(b => b.id === bookingId);
    const vendor = state.users.find(u => u.id === vendorId);
    if (!bk || !vendor) return;

    bk.status = 'shared_vendor';
    bk.vendorId = vendor.id;
    bk.vendorStatus = 'accepted';
    bk.vendorSettlementToAdmin = feePerSeat * Number(bk.seats || 1);
    bk.adminNote = `Confirmed availability & shared with ${vendor.name}.`;

    closeModal();
    showToast(`Booking ${bk.id} (${bk.seats} seats) shared with ${vendor.name}!`, 'success');
    saveAndRender();
  };

  function renderAdminParcelRequestCard(p) {
    return `
      <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] font-mono text-slate-600">${escapeHtml(p.id)}</span>
            <div class="font-display font-bold text-base text-brand-blueDeep">${escapeHtml(p.parcelType)} (${escapeHtml(p.parcelCategory)})</div>
            <div class="text-xs text-lime-900 font-semibold">${escapeHtml(p.source)} → ${escapeHtml(p.destination)} • ${escapeHtml(p.weightLabel)}</div>
            <div class="text-xs text-slate-600 mt-0.5">Sender: ${escapeHtml(p.senderName)} (${escapeHtml(p.senderPhone)}) → Receiver: ${escapeHtml(p.receiverName)} (${escapeHtml(p.receiverPhone)})</div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-brand-greenLight text-lime-900 border border-emerald-300">${escapeHtml(p.status.replace('_', ' '))}</span>
        </div>

        <div class="text-xs text-slate-600">
          Probable Range: <strong class="text-lime-900">${Store.formatCurrency(p.probableMin)} – ${Store.formatCurrency(p.probableMax)}</strong> • Final: <strong class="text-brand-blue">${Store.formatCurrency(p.finalAmount)}</strong>
        </div>

        ${p.status === 'rejected' && p.adminNote ? `
          <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <i class="fa-solid fa-circle-exclamation mr-1 text-rose-600"></i><strong>${escapeHtml(p.adminNote)}</strong>
          </div>
        ` : ''}

        <div class="flex flex-wrap gap-2 pt-2 border-t border-blue-200">
          <a href="tel:${escapeHtml(p.senderPhone)}" class="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-brand-blue text-xs font-bold">
            <i class="fa-solid fa-phone mr-1"></i>Call Sender
          </a>
          ${p.status === 'pending' ? `
            <button type="button" onclick="adminUpdateParcelStatus('${p.id}', 'approved')" class="px-3 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-bold">Approve</button>
            <button type="button" onclick="openRejectModal('parcel', '${p.id}')" class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold">Reject</button>
          ` : ''}
          ${p.status === 'approved' ? `
            <button type="button" onclick="adminUpdateParcelStatus('${p.id}', 'in_transit')" class="px-3 py-1.5 rounded-lg btn-cab-green text-xs font-black">Mark In-Transit</button>
          ` : ''}
          ${p.status === 'in_transit' ? `
            <button type="button" onclick="adminUpdateParcelStatus('${p.id}', 'delivered')" class="px-3 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-bold">Mark Delivered</button>
          ` : ''}
        </div>
      </div>
    `;
  }

  window.adminUpdateParcelStatus = function (parcelId, status, rejectionNote = '') {
    if (status === 'rejected' && !String(rejectionNote || '').trim()) {
      openRejectModal('parcel', parcelId);
      return;
    }
    const pcl = state.parcelBookings.find(p => p.id === parcelId);
    if (!pcl) return;
    pcl.status = status;
    if (status === 'rejected') {
      pcl.adminNote = String(rejectionNote).trim();
    } else if (status === 'approved' && (!pcl.adminNote || pcl.adminNote.startsWith('Parcel request raised'))) {
      pcl.adminNote = 'Approved by Admin.';
    }
    showToast(`Parcel ${parcelId} updated to ${status.replace('_', ' ')}.`, 'success');
    saveAndRender();
  };

  window.openRejectModal = function (kind, itemId) {
    const isParcel = kind === 'parcel';
    const item = isParcel
      ? state.parcelBookings.find(p => p.id === itemId)
      : state.seatBookings.find(b => b.id === itemId);
    if (!item) return;

    const ride = state.rides.find(r => r.id === item.rideId);
    const cfgReasons = state.backendConfig && Array.isArray(state.backendConfig.rejectionReasons)
      ? state.backendConfig.rejectionReasons.map(r => String(r || '').trim()).filter(Boolean)
      : [];
    const reasons = cfgReasons.length
      ? cfgReasons
      : (Array.isArray(Store.REJECTION_REASONS) && Store.REJECTION_REASONS.length
        ? Store.REJECTION_REASONS
        : ['Passenger Not Reachable', 'Duplicate Booking', 'Travel Plan Cancelled', 'Seats / Cab Unavailable', 'Pickup Point Out of Route', 'Other']);

    const subtitle = isParcel
      ? `${escapeHtml(item.senderName)} • ${escapeHtml(item.parcelType)} (${escapeHtml(item.source)} → ${escapeHtml(item.destination)})`
      : `${escapeHtml(item.passengerName)} • ${item.seats} Seat${item.seats > 1 ? 's' : ''}${ride ? ` (${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)})` : ''}`;

    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-rose-700">Admin Decision Required</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">Reject ${isParcel ? 'Parcel' : 'Booking'} ${escapeHtml(item.id)}</h3>
          <p class="text-xs text-slate-600 mt-0.5">${subtitle}</p>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit="submitRejectBooking(event, '${escapeHtml(kind)}', '${escapeHtml(itemId)}')" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">
            Reason for Rejection <span class="text-rose-600">*</span>
          </label>
          <select id="reject-reason-select" required onchange="toggleCustomRejectReason()"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            <option value="">Select rejection reason...</option>
            ${reasons.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label id="reject-note-label" class="block text-xs font-semibold text-slate-700 mb-1">
            Additional Note (Optional)
          </label>
          <textarea id="reject-reason-note" rows="2" placeholder="Optional details shown to passenger..."
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900 placeholder-slate-400"></textarea>
        </div>

        <div id="reject-reason-error" class="hidden p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"></div>

        <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <button type="button" onclick="closeModal()"
            class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue text-center">
            Cancel
          </button>
          <button type="submit"
            class="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5">
            <i class="fa-solid fa-ban"></i>
            <span>Confirm Rejection</span>
          </button>
        </div>
      </form>
    `;
  };

  window.toggleCustomRejectReason = function () {
    const sel = document.getElementById('reject-reason-select');
    const noteEl = document.getElementById('reject-reason-note');
    const labelEl = document.getElementById('reject-note-label');
    if (!sel || !noteEl || !labelEl) return;
    const isOther = sel.value === 'Other';
    noteEl.required = isOther;
    noteEl.placeholder = isOther ? 'Please enter the custom rejection reason...' : 'Optional details shown to passenger...';
    labelEl.innerHTML = isOther
      ? 'Custom Reason <span class="text-rose-600">*</span>'
      : 'Additional Note (Optional)';
  };

  window.submitRejectBooking = function (e, kind, itemId) {
    e.preventDefault();
    const sel = document.getElementById('reject-reason-select');
    const noteEl = document.getElementById('reject-reason-note');
    const errEl = document.getElementById('reject-reason-error');
    const reason = (sel?.value || '').trim();
    const extra = (noteEl?.value || '').trim();

    if (!reason) {
      if (errEl) {
        errEl.textContent = 'Please select a reason for rejection.';
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (reason === 'Other' && !extra) {
      if (errEl) {
        errEl.textContent = 'Please enter a custom reason when "Other" is selected.';
        errEl.classList.remove('hidden');
      }
      noteEl?.focus();
      return;
    }

    const formattedReason = reason === 'Other'
      ? `Rejected: ${extra}`
      : (extra ? `Rejected: ${reason} — ${extra}` : `Rejected: ${reason}`);

    closeModal();
    if (kind === 'parcel') {
      adminUpdateParcelStatus(itemId, 'rejected', formattedReason);
    } else {
      adminUpdateSeatStatus(itemId, 'rejected', formattedReason);
    }
  };

  // --- Admin Backend Rules & Parcel Pricing Configurator ---
  let adminRulesTab = null; // null (vertical row menu) | 'booking' | 'parcel' | 'rejections' | 'rates' | 'points' | 'version'
  let adminRulesEditCtx = null;  // { section, key, subKey? }

  function getRuleArrayBySection(section) {
    if (section === 'bookingRules') {
      if (!Array.isArray(state.backendConfig.bookingRules)) state.backendConfig.bookingRules = [];
      return state.backendConfig.bookingRules;
    }
    if (section === 'parcelRules') {
      if (!Array.isArray(state.backendConfig.parcelRules)) state.backendConfig.parcelRules = [];
      return state.backendConfig.parcelRules;
    }
    if (section === 'rejectionReasons') {
      if (!Array.isArray(state.backendConfig.rejectionReasons) || state.backendConfig.rejectionReasons.length === 0) {
        state.backendConfig.rejectionReasons = [...(Store.REJECTION_REASONS || ['Passenger Not Reachable', 'Duplicate Booking', 'Travel Plan Cancelled', 'Other'])];
      }
      return state.backendConfig.rejectionReasons;
    }
    return [];
  }

  function renderStructuredListSection({ section, title, subtitle, accentClass, placeholder, allowMandatory = false, minItems = 0 }) {
    const items = getRuleArrayBySection(section);
    return `
      <div class="futuristic-card rounded-3xl p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 class="font-display font-bold text-base ${accentClass}">${title}</h2>
            <p class="text-[11px] text-slate-600">${subtitle}</p>
          </div>
          <span class="self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-brand-blue">
            ${items.length} Item${items.length === 1 ? '' : 's'}
          </span>
        </div>

        <form onsubmit="addConfigListItem(event, '${section}', ${allowMandatory})" class="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-blue-200">
          <div class="flex flex-col sm:flex-row gap-2">
            <div class="flex-1">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">
                New Item <span class="text-rose-600">* (Required)</span>
              </label>
              <input id="add-input-${section}" type="text" required placeholder="${escapeHtml(placeholder)}"
                class="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900 placeholder-slate-400">
            </div>
            <div class="flex items-end">
              <button type="submit" class="w-full sm:w-auto px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider whitespace-nowrap">
                <i class="fa-solid fa-plus mr-1 text-brand-greenLight"></i>Add
              </button>
            </div>
          </div>
          ${allowMandatory ? `
            <label class="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
              <input id="add-req-${section}" type="checkbox" class="accent-blue-600 w-3.5 h-3.5">
              <span>Mark as <strong>Mandatory / Required</strong> rule (shows Required badge to passengers)</span>
            </label>
          ` : ''}
        </form>

        <div class="space-y-2">
          ${items.length === 0 ? `
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              No items configured yet. Use the required field above to add one.
            </div>
          ` : items.map((rawVal, idx) => {
            const text = String(rawVal || '');
            const isMandatory = allowMandatory && /^\[required\]\s*/i.test(text);
            const cleanDisplay = isMandatory ? text.replace(/^\[required\]\s*/i, '') : text;
            const isEditing = adminRulesEditCtx && adminRulesEditCtx.section === section && adminRulesEditCtx.key === idx;

            if (isEditing) {
              return `
                <form onsubmit="saveEditedListItem(event, '${section}', ${idx}, ${allowMandatory})"
                  class="p-3 rounded-2xl bg-blue-50/80 border-2 border-brand-blue space-y-2.5">
                  <div>
                    <label class="block text-[11px] font-semibold text-brand-blueDeep mb-1">
                      Edit Item #${idx + 1} <span class="text-rose-600">* (Required)</span>
                    </label>
                    <input id="edit-input-${section}-${idx}" type="text" required value="${escapeHtml(cleanDisplay)}"
                      class="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    ${allowMandatory ? `
                      <label class="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input id="edit-req-${section}-${idx}" type="checkbox" ${isMandatory ? 'checked' : ''} class="accent-blue-600 w-3.5 h-3.5">
                        <span>Mandatory / Required rule</span>
                      </label>
                    ` : '<span></span>'}
                    <div class="flex items-center gap-2">
                      <button type="button" onclick="cancelRuleItemEdit()"
                        class="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-600 hover:text-brand-blue">
                        Cancel
                      </button>
                      <button type="submit"
                        class="px-3.5 py-1.5 rounded-lg btn-bio-electric text-xs font-bold">
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              `;
            }

            return `
              <div class="p-3 rounded-2xl bg-white border border-blue-100 hover:border-blue-300 flex items-start justify-between gap-3 transition">
                <div class="flex items-start gap-2.5 min-w-0 flex-1">
                  <span class="w-6 h-6 rounded-lg bg-blue-50 text-brand-blue text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">${idx + 1}</span>
                  <div class="min-w-0 flex-1">
                    ${isMandatory ? '<span class="inline-block mb-1 mr-1.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black uppercase">Required</span>' : ''}
                    <span class="text-xs text-slate-800 leading-relaxed break-words">${escapeHtml(cleanDisplay)}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" onclick="startRuleItemEdit('${section}', ${idx})" title="Edit"
                    class="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-blue flex items-center justify-center text-xs transition">
                    <i class="fa-solid fa-pen"></i>
                  </button>
                  <button type="button" onclick="deleteConfigListItem('${section}', ${idx}, ${minItems})" title="Delete"
                    class="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center text-xs transition">
                    <i class="fa-solid fa-trash"></i>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  window.switchAdminRulesTab = function (tabId) {
    adminRulesTab = tabId || null;
    adminRulesEditCtx = null;
    renderApp();
    const scrollArea = document.getElementById('app-scroll-area');
    if (scrollArea) scrollArea.scrollTop = 0;
  };

  window.startRuleItemEdit = function (section, key, subKey = null) {
    adminRulesEditCtx = { section, key, subKey };
    renderApp();
    setTimeout(() => {
      const targetId = subKey !== null && subKey !== undefined
        ? `edit-input-${section}-${key}-${subKey}`
        : `edit-input-${section}-${key}`;
      const el = document.getElementById(targetId);
      if (el) {
        el.focus();
        if (typeof el.select === 'function') el.select();
      }
    }, 10);
  };

  window.cancelRuleItemEdit = function () {
    adminRulesEditCtx = null;
    renderApp();
  };

  window.addConfigListItem = function (e, section, allowMandatory = false) {
    e.preventDefault();
    const input = document.getElementById(`add-input-${section}`);
    const reqBox = allowMandatory ? document.getElementById(`add-req-${section}`) : null;
    const raw = (input?.value || '').trim();
    if (!raw) {
      showToast('This field is required.', 'error');
      input?.focus();
      return;
    }
    const items = getRuleArrayBySection(section);
    const val = allowMandatory && reqBox?.checked ? `[Required] ${raw.replace(/^\[required\]\s*/i, '')}` : raw;
    if (items.some(x => String(x).trim().toLowerCase() === val.toLowerCase())) {
      showToast('This item already exists.', 'info');
      return;
    }
    items.push(val);
    adminRulesEditCtx = null;
    showToast('Item added & published!', 'success');
    saveAndRender();
  };

  window.saveEditedListItem = function (e, section, idx, allowMandatory = false) {
    e.preventDefault();
    const input = document.getElementById(`edit-input-${section}-${idx}`);
    const reqBox = allowMandatory ? document.getElementById(`edit-req-${section}-${idx}`) : null;
    const raw = (input?.value || '').trim();
    if (!raw) {
      showToast('Item text is required.', 'error');
      input?.focus();
      return;
    }
    const items = getRuleArrayBySection(section);
    if (idx < 0 || idx >= items.length) return;
    items[idx] = allowMandatory && reqBox?.checked ? `[Required] ${raw.replace(/^\[required\]\s*/i, '')}` : raw;
    adminRulesEditCtx = null;
    showToast('Item updated & published!', 'success');
    saveAndRender();
  };

  window.deleteConfigListItem = function (section, idx, minItems = 0) {
    const items = getRuleArrayBySection(section);
    if (items.length <= minItems) {
      showToast(`At least ${minItems} item must remain configured.`, 'error');
      return;
    }
    items.splice(idx, 1);
    adminRulesEditCtx = null;
    showToast('Item removed.', 'info');
    saveAndRender();
  };

  window.addParcelWeightRate = function (e) {
    e.preventDefault();
    const label = (document.getElementById('add-weight-label')?.value || '').trim();
    const minPrice = Number(document.getElementById('add-weight-min')?.value || 0);
    const maxPrice = Number(document.getElementById('add-weight-max')?.value || 0);
    if (!label || minPrice <= 0) {
      showToast('Weight label and valid Min ₹ are required.', 'error');
      return;
    }
    if (!Array.isArray(state.backendConfig.parcelWeights)) state.backendConfig.parcelWeights = [];
    state.backendConfig.parcelWeights.push({
      id: Store.generateId('w'),
      label,
      minPrice,
      maxPrice: Math.max(minPrice, maxPrice)
    });
    adminRulesEditCtx = null;
    showToast('Parcel weight rate added!', 'success');
    saveAndRender();
  };

  window.saveEditedWeightRate = function (e, idx) {
    e.preventDefault();
    const w = (state.backendConfig.parcelWeights || [])[idx];
    if (!w) return;
    const label = (document.getElementById(`edit-input-parcelWeight-${idx}`)?.value || '').trim();
    const minPrice = Number(document.getElementById(`edit-wmin-parcelWeight-${idx}`)?.value || 0);
    const maxPrice = Number(document.getElementById(`edit-wmax-parcelWeight-${idx}`)?.value || 0);
    if (!label || minPrice <= 0) {
      showToast('Weight label and valid Min ₹ are required.', 'error');
      return;
    }
    w.label = label;
    w.minPrice = minPrice;
    w.maxPrice = Math.max(minPrice, maxPrice);
    adminRulesEditCtx = null;
    showToast('Parcel rate updated!', 'success');
    saveAndRender();
  };

  window.deleteParcelWeightRate = function (idx) {
    if (!Array.isArray(state.backendConfig.parcelWeights) || state.backendConfig.parcelWeights.length <= 1) {
      showToast('At least 1 parcel weight tier must remain.', 'error');
      return;
    }
    state.backendConfig.parcelWeights.splice(idx, 1);
    adminRulesEditCtx = null;
    showToast('Weight tier deleted.', 'info');
    saveAndRender();
  };

  function syncPopularCitiesFromRoutePoints() {
    const cities = Object.keys(state.backendConfig.routePoints || {});
    if (cities.length > 0) state.backendConfig.popularCities = cities;
  }

  window.addRoutePointSpot = function (e, forcedCity = null) {
    e.preventDefault();
    const cityInput = forcedCity ? null : document.getElementById('add-route-city');
    const spotInput = document.getElementById(forcedCity ? `add-spot-for-${forcedCity}` : 'add-route-spot');
    const city = (forcedCity || cityInput?.value || '').trim();
    const spot = (spotInput?.value || '').trim();
    if (!city || !spot) {
      showToast('Both City and Spot Name are required.', 'error');
      return;
    }
    if (!state.backendConfig.routePoints) state.backendConfig.routePoints = {};
    const existingKey = Object.keys(state.backendConfig.routePoints).find(k => k.toLowerCase() === city.toLowerCase()) || city;
    if (!Array.isArray(state.backendConfig.routePoints[existingKey])) state.backendConfig.routePoints[existingKey] = [];
    if (!state.backendConfig.routePoints[existingKey].some(p => p.toLowerCase() === spot.toLowerCase())) {
      state.backendConfig.routePoints[existingKey].push(spot);
    }
    syncPopularCitiesFromRoutePoints();
    adminRulesEditCtx = null;
    showToast(`Added "${spot}" under ${existingKey}.`, 'success');
    saveAndRender();
  };

  window.saveEditedRouteSpot = function (e, cityKey, spotIdx) {
    e.preventDefault();
    const input = document.getElementById(`edit-input-routeSpot-${cityKey}-${spotIdx}`);
    const val = (input?.value || '').trim();
    if (!val) {
      showToast('Spot name is required.', 'error');
      input?.focus();
      return;
    }
    const arr = (state.backendConfig.routePoints || {})[cityKey];
    if (!Array.isArray(arr) || spotIdx < 0 || spotIdx >= arr.length) return;
    arr[spotIdx] = val;
    adminRulesEditCtx = null;
    showToast('Pickup/Drop spot updated!', 'success');
    saveAndRender();
  };

  window.deleteRoutePointSpot = function (cityKey, spotIdx) {
    const arr = (state.backendConfig.routePoints || {})[cityKey];
    if (!Array.isArray(arr)) return;
    arr.splice(spotIdx, 1);
    if (arr.length === 0) {
      delete state.backendConfig.routePoints[cityKey];
    }
    syncPopularCitiesFromRoutePoints();
    adminRulesEditCtx = null;
    showToast('Spot removed.', 'info');
    saveAndRender();
  };

  window.deleteRouteCityGroup = function (cityKey) {
    if (!state.backendConfig.routePoints) return;
    if (Object.keys(state.backendConfig.routePoints).length <= 1) {
      showToast('Keep at least one city in route points.', 'error');
      return;
    }
    delete state.backendConfig.routePoints[cityKey];
    syncPopularCitiesFromRoutePoints();
    adminRulesEditCtx = null;
    showToast(`Removed ${cityKey} route points.`, 'info');
    saveAndRender();
  };

  window.saveAppVersionPolicy = function (e) {
    e.preventDefault();
    const currentUser = getCurrentUser();
    if (!currentUser || currentUser.role !== 'superadmin') {
      showToast('Only Super Admin can change app version policy.', 'error');
      return;
    }

    const softEnabled = Boolean(document.getElementById('cfg-soft-enabled')?.checked);
    const rawSoftCode = (document.getElementById('cfg-soft-code')?.value || '').trim();
    const softCode = parseInt(rawSoftCode, 10);
    const softMsg = (document.getElementById('cfg-soft-message')?.value || '').trim();

    const forceEnabled = Boolean(document.getElementById('cfg-force-enabled')?.checked);
    const rawForceCode = (document.getElementById('cfg-force-code')?.value || '').trim();
    const forceCode = parseInt(rawForceCode, 10);
    const forceMsg = (document.getElementById('cfg-force-message')?.value || '').trim();

    const androidUrlInput = (document.getElementById('cfg-android-store-url')?.value || '').trim();
    const iosUrlInput = (document.getElementById('cfg-ios-store-url')?.value || '').trim();

    if (!/^\d+$/.test(rawSoftCode) || !Number.isFinite(softCode) || softCode < 1) {
      showToast('Soft Update Version Code must be a positive integer (e.g. 30).', 'error');
      return;
    }
    if (!/^\d+$/.test(rawForceCode) || !Number.isFinite(forceCode) || forceCode < 1) {
      showToast('Force Update Version Code must be a positive integer (e.g. 25).', 'error');
      return;
    }

    state.backendConfig.softUpdateEnabled = softEnabled;
    state.backendConfig.softUpdateVersionCode = softCode;
    state.backendConfig.forceUpdateEnabled = forceEnabled;
    state.backendConfig.forceUpdateVersionCode = forceCode;
    if (softMsg) state.backendConfig.softUpdateMessage = softMsg;
    if (forceMsg) state.backendConfig.forceUpdateMessage = forceMsg;
    state.backendConfig.versionCode = Math.max(softCode, forceCode);
    state.backendConfig.updatePolicy = forceEnabled ? 'force' : (softEnabled ? 'soft' : 'none');
    if (androidUrlInput) state.backendConfig.androidStoreUrl = androidUrlInput;
    if (iosUrlInput) state.backendConfig.iosStoreUrl = iosUrlInput;
    state.backendConfig.updateUrl = state.backendConfig.androidStoreUrl || state.backendConfig.iosStoreUrl;

    if (softEnabled && forceEnabled && forceCode > softCode) {
      showToast(`Saved! Note: Force Code (${forceCode}) overrides Soft Code (${softCode}) because checks use <= threshold.`, 'info');
    } else {
    showToast('App version & Soft/Force update settings saved!', 'success');
    }
    saveAndRender();
  };

  window.saveShareAppConfig = function (e) {
    e.preventDefault();
    const currentUser = getCurrentUser();
    if (!currentUser || currentUser.role !== 'superadmin') {
      showToast('Only Super Admin can change share app content.', 'error');
      return;
    }
    const title = (document.getElementById('cfg-share-title')?.value || '').trim();
    const message = (document.getElementById('cfg-share-message')?.value || '').trim();
    if (!message) {
      showToast('Invite message is required.', 'error');
      return;
    }
    state.backendConfig.shareAppTitle = title || 'DailyCab — Daily Cab & Parcel App';
    state.backendConfig.shareAppMessage = message;
    showToast('Share app content updated for all users!', 'success');
    saveAndRender();
  };

  function renderAdminRulesView() {
    const currentUser = getCurrentUser();
    const isSuperAdmin = currentUser && currentUser.role === 'superadmin';

    const bookingCount = (state.backendConfig.bookingRules || []).length;
    const parcelCount = (state.backendConfig.parcelRules || []).length;
    const rejCount = (Array.isArray(state.backendConfig.rejectionReasons) && state.backendConfig.rejectionReasons.length
      ? state.backendConfig.rejectionReasons
      : (Store.REJECTION_REASONS || [])).length;
    const rateCount = (state.backendConfig.parcelWeights || []).length;
    const cityCount = Object.keys(state.backendConfig.routePoints || {}).length;

    const softEnabled = state.backendConfig.softUpdateEnabled !== undefined
      ? Boolean(state.backendConfig.softUpdateEnabled)
      : state.backendConfig.updatePolicy === 'soft';
    const softCode = Number(state.backendConfig.softUpdateVersionCode || state.backendConfig.versionCode || Store.APP_META.versionCode || 30);
    const forceEnabled = state.backendConfig.forceUpdateEnabled !== undefined
      ? Boolean(state.backendConfig.forceUpdateEnabled)
      : state.backendConfig.updatePolicy === 'force';
    const forceCode = Number(state.backendConfig.forceUpdateVersionCode || 25);
    const softMsg = state.backendConfig.softUpdateMessage || state.backendConfig.updateMessage || 'A new update of DailyCab is available. Tap OK to continue.';
    const forceMsg = state.backendConfig.forceUpdateMessage || state.backendConfig.updateMessage || 'Please update the DailyCab application from the store to continue.';
    const androidStoreUrl = state.backendConfig.androidStoreUrl || state.backendConfig.updateUrl || 'https://play.google.com/store/apps/details?id=in.co.dailycab';
    const iosStoreUrl = state.backendConfig.iosStoreUrl || 'https://apps.apple.com/app/dailycab';

    const versionBadgeParts = [];
    if (forceEnabled) versionBadgeParts.push(`Force ≤ ${forceCode}`);
    if (softEnabled) versionBadgeParts.push(`Soft ≤ ${softCode}`);
    const versionBadge = versionBadgeParts.length ? versionBadgeParts.join(' • ') : 'Disabled';

    const menuRows = [
      {
        id: 'booking',
        label: 'Booking Rules',
        desc: 'Passenger seat booking rules & mandatory checks',
        badge: `${bookingCount} rule${bookingCount === 1 ? '' : 's'}`,
        icon: 'fa-car-side',
        iconBox: 'bg-blue-50 text-brand-blue'
      },
      {
        id: 'parcel',
        label: 'Parcel Rules',
        desc: 'Parcel packaging, verification & transit rules',
        badge: `${parcelCount} rule${parcelCount === 1 ? '' : 's'}`,
        icon: 'fa-box-open',
        iconBox: 'bg-emerald-50 text-emerald-700'
      },
      {
        id: 'rejections',
        label: 'Rejection Reasons',
        desc: 'Reasons required when rejecting a ride or parcel',
        badge: `${rejCount} reason${rejCount === 1 ? '' : 's'}`,
        icon: 'fa-ban',
        iconBox: 'bg-rose-50 text-rose-600'
      },
      {
        id: 'rates',
        label: 'Parcel Rates',
        desc: 'Weight slabs & probable fare ranges',
        badge: `${rateCount} tier${rateCount === 1 ? '' : 's'}`,
        icon: 'fa-indian-rupee-sign',
        iconBox: 'bg-amber-50 text-amber-700'
      },
      {
        id: 'points',
        label: 'Pickup & Drop Points',
        desc: 'Predefined city boarding and drop-off spots',
        badge: `${cityCount} cit${cityCount === 1 ? 'y' : 'ies'}`,
        icon: 'fa-location-dot',
        iconBox: 'bg-sky-50 text-sky-700'
      }
    ];
    if (isSuperAdmin) {
      menuRows.push({
        id: 'version',
        label: 'App Version',
        desc: 'Soft update & force update version codes',
        badge: versionBadge,
        icon: 'fa-code-branch',
        iconBox: 'bg-indigo-50 text-indigo-700'
      });
      menuRows.push({
        id: 'share',
        label: 'Share App Content',
        desc: 'Message auto-populated when users share app with contacts',
        badge: 'Super Admin',
        icon: 'fa-share-nodes',
        iconBox: 'bg-sky-50 text-brand-blue'
      });
    }

    if (!adminRulesTab || !menuRows.some(r => r.id === adminRulesTab)) {
      return `
        <div class="space-y-5 max-w-2xl">
          <div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">Rules, Rates &amp; App Config</h1>
            <p class="text-xs text-slate-600">Select a category below to manage individual rules, rates, pickup spots, or app version policy.</p>
          </div>

          <div class="futuristic-card rounded-3xl p-5 sm:p-6 divide-y divide-blue-100 text-sm">
            ${menuRows.map((row, idx) => `
              <button type="button" onclick="switchAdminRulesTab('${row.id}')"
                class="w-full py-3.5 ${idx === 0 ? 'first:pt-1' : ''} ${idx === menuRows.length - 1 ? 'last:pb-1' : ''} flex items-center justify-between gap-3 text-left hover:text-brand-blue transition">
                <span class="flex items-center gap-3 min-w-0">
                  <span class="w-9 h-9 rounded-xl ${row.iconBox} flex items-center justify-center shrink-0">
                    <i class="fa-solid ${row.icon}"></i>
                  </span>
                  <span class="min-w-0">
                    <span class="block font-display font-bold text-brand-blueDeep">${escapeHtml(row.label)}</span>
                    <span class="block text-xs text-slate-500 truncate">${escapeHtml(row.desc)}</span>
                  </span>
                </span>
                <span class="flex items-center gap-2 shrink-0">
                  <span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">${escapeHtml(row.badge)}</span>
                  <i class="fa-solid fa-chevron-right text-xs text-slate-400"></i>
                </span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    const activeRow = menuRows.find(r => r.id === adminRulesTab);
    let bodyHtml = '';
    if (adminRulesTab === 'booking') {
      bodyHtml = renderStructuredListSection({
        section: 'bookingRules',
        title: '<i class="fa-solid fa-car-side mr-1.5"></i>Seat Booking Rules',
        subtitle: 'Shown to passengers during seat confirmation. Add mandatory or advisory rules.',
        accentClass: 'text-brand-blue',
        placeholder: 'e.g. Carry valid photo ID during highway boarding',
        allowMandatory: true,
        minItems: 0
      });
    } else if (adminRulesTab === 'parcel') {
      bodyHtml = renderStructuredListSection({
        section: 'parcelRules',
        title: '<i class="fa-solid fa-box-open mr-1.5"></i>Parcel Booking Rules',
        subtitle: 'Shown before parcel request submission.',
        accentClass: 'text-lime-900',
        placeholder: 'e.g. Sender phone must remain reachable until delivery',
        allowMandatory: true,
        minItems: 0
      });
    } else if (adminRulesTab === 'rejections') {
      bodyHtml = renderStructuredListSection({
        section: 'rejectionReasons',
        title: '<i class="fa-solid fa-ban mr-1.5 text-rose-600"></i>Booking Rejection Reasons',
        subtitle: 'Admins must pick one of these reasons when rejecting a seat or parcel booking. Keep "Other" to allow custom text.',
        accentClass: 'text-rose-800',
        placeholder: 'e.g. Incorrect Pickup Address',
        allowMandatory: false,
        minItems: 1
      });
    } else if (adminRulesTab === 'rates') {
      const weights = state.backendConfig.parcelWeights || [];
      bodyHtml = `
        <div class="futuristic-card rounded-3xl p-5 space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 class="font-display font-bold text-base text-brand-blueDeep">Parcel Weight Probable Rate Ranges (₹)</h2>
              <p class="text-[11px] text-slate-600">Add, edit, or delete weight tiers used to compute instant parcel price ranges.</p>
            </div>
            <span class="self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-brand-blue">
              ${weights.length} Tier${weights.length === 1 ? '' : 's'}
            </span>
          </div>

          <form onsubmit="addParcelWeightRate(event)" class="p-3.5 rounded-2xl bg-slate-50 border border-blue-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div class="sm:col-span-6">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Weight Slab Label <span class="text-rose-600">*</span></label>
              <input id="add-weight-label" type="text" required placeholder="e.g. 30 – 50 kg (Large Crate)"
                class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Min ₹ <span class="text-rose-600">*</span></label>
              <input id="add-weight-min" type="number" min="10" required placeholder="950"
                class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-700 mb-1">Max ₹ <span class="text-rose-600">*</span></label>
              <input id="add-weight-max" type="number" min="10" required placeholder="1350"
                class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
            </div>
            <div class="sm:col-span-2">
              <button type="submit" class="w-full px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
                + Add
              </button>
            </div>
          </form>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${weights.map((w, idx) => {
              const isEditing = adminRulesEditCtx && adminRulesEditCtx.section === 'parcelWeight' && adminRulesEditCtx.key === idx;
              if (isEditing) {
                return `
                  <form onsubmit="saveEditedWeightRate(event, ${idx})" class="p-4 rounded-2xl bg-blue-50/80 border-2 border-brand-blue space-y-2.5">
                    <div>
                      <label class="block text-[11px] font-semibold text-brand-blueDeep mb-1">Weight Label <span class="text-rose-600">*</span></label>
                      <input id="edit-input-parcelWeight-${idx}" type="text" required value="${escapeHtml(w.label)}"
                        class="w-full px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900">
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <div>
                        <label class="block text-[10px] text-slate-600">Min ₹ *</label>
                        <input id="edit-wmin-parcelWeight-${idx}" type="number" min="10" required value="${w.minPrice}"
                          class="w-full px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900">
                      </div>
                      <div>
                        <label class="block text-[10px] text-slate-600">Max ₹ *</label>
                        <input id="edit-wmax-parcelWeight-${idx}" type="number" min="10" required value="${w.maxPrice}"
                          class="w-full px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900">
                      </div>
                    </div>
                    <div class="flex justify-end gap-2">
                      <button type="button" onclick="cancelRuleItemEdit()" class="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-600">Cancel</button>
                      <button type="submit" class="px-3.5 py-1.5 rounded-lg btn-bio-electric text-xs font-bold">Save</button>
                    </div>
                  </form>
                `;
              }
              return `
                <div class="p-4 rounded-2xl bg-white border border-blue-200 flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs font-bold text-brand-blueDeep">${escapeHtml(w.label)}</div>
                    <div class="text-sm font-black text-brand-blue mt-1">${Store.formatCurrency(w.minPrice)} – ${Store.formatCurrency(w.maxPrice)}</div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="startRuleItemEdit('parcelWeight', ${idx})" title="Edit"
                      class="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-blue flex items-center justify-center text-xs">
                      <i class="fa-solid fa-pen"></i>
                    </button>
                    <button type="button" onclick="deleteParcelWeightRate(${idx})" title="Delete"
                      class="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center text-xs">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (adminRulesTab === 'points') {
      const rpEntries = Object.entries(state.backendConfig.routePoints || {});
      bodyHtml = `
        <div class="space-y-5">
          ${getCityDatalistHtml()}
          <div class="futuristic-card rounded-3xl p-5 space-y-4">
            <div>
              <h2 class="font-display font-bold text-base text-brand-blueDeep">Add Predefined Pickup / Drop Spot</h2>
              <p class="text-[11px] text-slate-600">Add spots per city. Shown in Create Ride and Passenger Booking dropdowns.</p>
            </div>
            <form onsubmit="addRoutePointSpot(event)" class="p-3.5 rounded-2xl bg-slate-50 border border-blue-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div class="sm:col-span-5">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">City Name <span class="text-rose-600">*</span></label>
                <input id="add-route-city" list="dailycab-cities" type="text" required placeholder="e.g. Shrirampur or Pune"
                  class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
              </div>
              <div class="sm:col-span-5">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Spot Name <span class="text-rose-600">*</span></label>
                <input id="add-route-spot" type="text" required placeholder="e.g. Belapur Road Corner"
                  class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
              </div>
              <div class="sm:col-span-2">
                <button type="submit" class="w-full px-4 py-2 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
                  + Add
                </button>
              </div>
            </form>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            ${rpEntries.map(([cityKey, pts]) => {
              const spotList = Array.isArray(pts) ? pts : [];
              return `
                <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="font-display font-bold text-sm text-brand-blueDeep">${escapeHtml(cityKey)}</div>
                      <div class="text-[11px] text-slate-500">${spotList.length} spot${spotList.length === 1 ? '' : 's'}</div>
                    </div>
                    <button type="button" onclick="deleteRouteCityGroup('${escapeHtml(cityKey)}')" title="Remove City"
                      class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold">
                      <i class="fa-solid fa-trash mr-1"></i>Delete City
                    </button>
                  </div>

                  <div class="space-y-1.5">
                    ${spotList.map((pt, sIdx) => {
                      const isEditing = adminRulesEditCtx && adminRulesEditCtx.section === 'routeSpot' && adminRulesEditCtx.key === cityKey && adminRulesEditCtx.subKey === sIdx;
                      if (isEditing) {
                        return `
                          <form onsubmit="saveEditedRouteSpot(event, '${escapeHtml(cityKey)}', ${sIdx})" class="flex gap-1.5 items-center">
                            <input id="edit-input-routeSpot-${escapeHtml(cityKey)}-${sIdx}" type="text" required value="${escapeHtml(pt)}"
                              class="flex-1 px-3 py-1.5 rounded-lg bg-white border border-brand-blue text-xs text-slate-900">
                            <button type="submit" class="px-2.5 py-1.5 rounded-lg btn-bio-electric text-[11px] font-bold">Save</button>
                            <button type="button" onclick="cancelRuleItemEdit()" class="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold">Cancel</button>
                          </form>
                        `;
                      }
                      return `
                        <div class="px-3 py-2 rounded-xl bg-slate-50 border border-blue-100 flex items-center justify-between gap-2 text-xs">
                          <span class="text-slate-800 font-medium truncate">${escapeHtml(pt)}</span>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="startRuleItemEdit('routeSpot', '${escapeHtml(cityKey)}', ${sIdx})" title="Edit Spot"
                              class="w-7 h-7 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-blue flex items-center justify-center text-[11px]">
                              <i class="fa-solid fa-pen"></i>
                            </button>
                            <button type="button" onclick="deleteRoutePointSpot('${escapeHtml(cityKey)}', ${sIdx})" title="Delete Spot"
                              class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center text-[11px]">
                              <i class="fa-solid fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>

                  <form onsubmit="addRoutePointSpot(event, '${escapeHtml(cityKey)}')" class="flex gap-1.5 pt-1">
                    <input id="add-spot-for-${escapeHtml(cityKey)}" type="text" required placeholder="Add spot to ${escapeHtml(cityKey)}..."
                      class="flex-1 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-xs text-slate-900">
                    <button type="submit" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue text-xs font-bold">
                      + Add
                    </button>
                  </form>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (adminRulesTab === 'version' && isSuperAdmin) {
      bodyHtml = `
        <form onsubmit="saveAppVersionPolicy(event)" class="futuristic-card rounded-3xl p-5 sm:p-6 space-y-5 max-w-3xl">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 class="font-display font-bold text-base text-brand-blueDeep">
                <i class="fa-solid fa-code-branch mr-1.5 text-brand-blue"></i>Soft &amp; Force Update Version Codes (Super Admin Only)
              </h2>
              <p class="text-[11px] text-slate-600">
                Applies to Android (APK) &amp; iOS (IPA) apps only (web always loads the latest build). Splash API checks Force Code first (<code>client &le; Force Code</code> &rarr; blocking Store Update), then Soft Code (<code>client &le; Soft Code</code> &rarr; OK dialog).
              </p>
            </div>
            <span class="self-start sm:self-auto px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-brand-blue">
              Client Code ${Number(Store.APP_META.versionCode || 30)}
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Force Update Version Code -->
            <div class="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="font-display font-bold text-sm text-rose-800">Force Update</span>
                <label class="inline-flex items-center gap-2 text-xs font-bold text-rose-800 cursor-pointer">
                  <input id="cfg-force-enabled" type="checkbox" ${forceEnabled ? 'checked' : ''} class="accent-rose-600 w-4 h-4">
                  <span>Enabled</span>
                </label>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Force Update Version Code *</label>
                <input id="cfg-force-code" type="number" min="1" step="1" required value="${forceCode}" placeholder="e.g. 25"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-white border border-rose-200 text-sm font-mono text-slate-900">
                <p class="text-[11px] text-slate-600 mt-1">Builds &le; this code see a blocking dialog with an <strong>Update</strong> button.</p>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Force Update Message</label>
                <input id="cfg-force-message" type="text" required value="${escapeHtml(forceMsg)}"
                  class="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs text-slate-900">
              </div>
            </div>

            <!-- Soft Update Version Code -->
            <div class="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="font-display font-bold text-sm text-brand-blueDeep">Soft Update</span>
                <label class="inline-flex items-center gap-2 text-xs font-bold text-brand-blue cursor-pointer">
                  <input id="cfg-soft-enabled" type="checkbox" ${softEnabled ? 'checked' : ''} class="accent-blue-600 w-4 h-4">
                  <span>Enabled</span>
                </label>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Soft Update Version Code *</label>
                <input id="cfg-soft-code" type="number" min="1" step="1" required value="${softCode}" placeholder="e.g. 30"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-sm font-mono text-slate-900">
                <p class="text-[11px] text-slate-600 mt-1">Builds &le; this code (and &gt; Force Code) see an <strong>OK</strong> dialog.</p>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Soft Update Message</label>
                <input id="cfg-soft-message" type="text" required value="${escapeHtml(softMsg)}"
                  class="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-slate-900">
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Google Play Store URL (Android)</label>
              <input id="cfg-android-store-url" type="url" required value="${escapeHtml(androidStoreUrl)}" placeholder="https://play.google.com/store/apps/details?id=..."
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Apple App Store URL (iOS)</label>
              <input id="cfg-ios-store-url" type="url" required value="${escapeHtml(iosStoreUrl)}" placeholder="https://apps.apple.com/app/..."
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900">
            </div>
          </div>

          <button type="submit" class="px-6 py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            <i class="fa-solid fa-cloud-arrow-up mr-1.5 text-brand-greenLight"></i> Save Version Policy
          </button>
        </form>
      `;
    } else if (adminRulesTab === 'share' && isSuperAdmin) {
      const currentShare = getShareAppPayload();
      bodyHtml = `
        <form onsubmit="saveShareAppConfig(event)" class="futuristic-card rounded-3xl p-6 space-y-5">
          <div>
            <h2 class="font-display font-bold text-base text-brand-blueDeep">Share App Intent Content (Super Admin Only)</h2>
            <p class="text-xs text-slate-600 mt-0.5">This message is auto-populated when any user taps <strong>Settings &rarr; Share App</strong> to share with a contact.</p>
          </div>

          <div class="space-y-4">
            <div>
              <label for="cfg-share-title" class="block text-xs font-semibold text-slate-700 mb-1">Share Sheet Title</label>
              <input id="cfg-share-title" type="text" required value="${escapeHtml(currentShare.title)}" placeholder="DailyCab — Daily Cab & Parcel App"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            </div>

            <div>
              <label for="cfg-share-message" class="block text-xs font-semibold text-slate-700 mb-1">Auto-Populated Invite Message *</label>
              <textarea id="cfg-share-message" rows="4" required placeholder="Book daily shared cabs & fast parcel delivery..."
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">${escapeHtml(currentShare.text)}</textarea>
              <p class="text-[11px] text-slate-500 mt-1">Include your website or Play Store / App Store link directly in the message.</p>
            </div>
          </div>

          <button type="submit" class="px-6 py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            <i class="fa-solid fa-cloud-arrow-up mr-1.5 text-brand-greenLight"></i> Save Share Content
          </button>
        </form>
      `;
    }

    return `
      <div class="space-y-5 max-w-3xl">
        <div class="flex items-center gap-3">
          <button type="button" onclick="switchAdminRulesTab(null)"
            class="w-9 h-9 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-brand-blueDeep flex items-center justify-center shrink-0 transition"
            title="Back to Rules &amp; Rates">
            <i class="fa-solid fa-arrow-left text-sm"></i>
          </button>
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Rules, Rates &amp; App Config</div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">${escapeHtml(activeRow ? activeRow.label : 'Details')}</h1>
          </div>
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  // --- Admin / Super Admin Users & Role Management View ---
  let adminUsersSubTab = 'assign'; // 'assign' | 'create'
  let adminUserRoleFilter = 'all';
  let adminUserPhoneSearch = '';

  function renderAdminUsersListHtml(currentUser) {
    const isSuperAdmin = currentUser && currentUser.role === 'superadmin';
    const rolePillColors = {
      superadmin: 'bg-brand-blueDeep text-white',
      admin: 'bg-brand-blue text-white',
      vendor: 'bg-brand-green text-brand-blueDeep',
      helper: 'bg-blue-100 text-brand-blueDeep',
      passenger: 'bg-slate-100 text-slate-800'
    };

    const q = normalizePhone(adminUserPhoneSearch);
    const filteredUsers = state.users.filter(u => {
      if (adminUserRoleFilter !== 'all' && u.role !== adminUserRoleFilter) return false;
      if (q) {
        const uPhone = normalizePhone(u.phone);
        if (!uPhone.includes(q)) return false;
      }
      return true;
    });

    if (filteredUsers.length === 0) {
      return `
        <div class="p-6 rounded-2xl bg-white border border-blue-200 text-center space-y-2.5 text-xs text-slate-600">
          <div class="font-bold text-brand-blueDeep text-sm">
            ${q ? `No user found matching mobile number "${escapeHtml(q)}"` : 'No users match the selected filter.'}
          </div>
          ${q ? `
            <button type="button" onclick="switchAdminUsersSubTab('create')"
              class="px-4 py-2 rounded-xl bg-brand-blue text-white font-bold text-xs">
              + Create New User with ${escapeHtml(q)}
            </button>
          ` : ''}
        </div>
      `;
    }

    return `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        ${filteredUsers.map(u => {
          const canModify = u.role !== 'superadmin' && (isSuperAdmin || u.role !== 'admin');
          const isLocked = u.lockedUntil && u.lockedUntil > Date.now();
          return `
            <div class="glass-panel-dark rounded-2xl p-4 flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-display font-bold text-base text-brand-blueDeep">${escapeHtml(u.name)}</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${rolePillColors[u.role] || rolePillColors.passenger}">
                    ${escapeHtml(u.role)}
                  </span>
                  ${isLocked ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-300">LOCKED</span>' : ''}
                </div>
                <div class="text-xs text-slate-600 mt-1">${escapeHtml(u.phone)} • ${escapeHtml(u.email)} • ${escapeHtml(u.city || '')}</div>
                ${u.vehicleName ? `<div class="text-xs text-brand-blue font-semibold mt-0.5">${escapeHtml(u.vehicleName)} (${escapeHtml(u.vehicleNumber || '')})</div>` : ''}
                ${u.assignedHub ? `<div class="text-xs text-brand-blue font-semibold mt-0.5">Hub: ${escapeHtml(u.assignedHub)}</div>` : ''}
              </div>
              ${canModify ? `
                <div class="flex flex-col gap-1.5 shrink-0">
                  <button type="button" onclick="openAssignRoleModal('${u.id}')"
                    class="px-3 py-1.5 rounded-xl btn-cab-green text-xs font-bold">
                    Assign Role
                  </button>
                  <button type="button" onclick="openResetPinModal('${u.id}')"
                    class="px-3 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue text-[11px] font-bold">
                    ${isLocked ? 'Unlock &amp; Reset PIN' : 'Reset PIN'}
                  </button>
                  <button type="button" onclick="openSendOfferModal('${u.id}')"
                    class="px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-bold">
                    <i class="fa-solid fa-gift mr-1"></i>Send Offer
                  </button>
                  ${isSuperAdmin ? `
                    <button type="button" onclick="deleteUserBySuperAdmin('${u.id}')"
                      class="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold">
                      Remove
                    </button>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  window.switchAdminUsersSubTab = function (tab) {
    adminUsersSubTab = tab === 'create' ? 'create' : 'assign';
    renderApp();
    if (adminUsersSubTab === 'create' && adminUserPhoneSearch) {
      const pEl = document.getElementById('adm-usr-phone');
      if (pEl && !pEl.value) pEl.value = normalizePhone(adminUserPhoneSearch).slice(0, 10);
    }
  };

  window.handleAdminUserPhoneSearchInput = function (val) {
    adminUserPhoneSearch = String(val || '').replace(/[^0-9]/g, '').slice(0, 10);
    const inputEl = document.getElementById('adm-user-phone-search');
    if (inputEl && inputEl.value !== adminUserPhoneSearch) inputEl.value = adminUserPhoneSearch;
    const listWrap = document.getElementById('adm-users-results-wrap');
    const clearBtn = document.getElementById('adm-user-phone-clear');
    if (clearBtn) clearBtn.classList.toggle('hidden', !adminUserPhoneSearch);
    if (listWrap) listWrap.innerHTML = renderAdminUsersListHtml(getCurrentUser());
  };

  function renderAdminUsersView(currentUser) {
    if (!currentUser || currentUser.role !== 'superadmin') {
      return renderAdminOverviewView(currentUser);
    }
    const isSuperAdmin = currentUser.role === 'superadmin';

    return `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">Users &amp; Role Management</h1>
            <p class="text-xs text-slate-600">
              Search a registered user by mobile number to assign a role, or switch to the Create User tab.
            </p>
          </div>
          <div class="inline-flex p-1 rounded-2xl bg-blue-50 border border-blue-200 self-start">
            <button type="button" onclick="switchAdminUsersSubTab('assign')"
              class="px-4 py-2 rounded-xl text-xs font-bold transition ${
                adminUsersSubTab === 'assign' ? 'bg-brand-blue text-white shadow-sm' : 'text-slate-600 hover:text-brand-blue'
              }">
              <i class="fa-solid fa-magnifying-glass mr-1.5"></i>Assign Role
            </button>
            <button type="button" onclick="switchAdminUsersSubTab('create')"
              class="px-4 py-2 rounded-xl text-xs font-bold transition ${
                adminUsersSubTab === 'create' ? 'bg-brand-blue text-white shadow-sm' : 'text-slate-600 hover:text-brand-blue'
              }">
              <i class="fa-solid fa-user-plus mr-1.5"></i>Create User
            </button>
          </div>
        </div>

        ${adminUsersSubTab === 'create' ? `
          <!-- Create User Tab -->
          <form onsubmit="handleAdminCreateUser(event)" class="futuristic-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 class="font-display font-bold text-lg text-brand-blueDeep">Create User Manually</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Assign Role</label>
                <select id="adm-usr-role" onchange="toggleAdminCreateUserFields()"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm font-semibold text-slate-900">
                  <option value="vendor">Vendor (Fleet Partner)</option>
                  <option value="helper">Helper (Hub Staff)</option>
                  <option value="passenger">Passenger</option>
                  ${isSuperAdmin ? '<option value="admin">Admin (Dispatch Manager)</option>' : ''}
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input id="adm-usr-name" type="text" required placeholder="e.g. Suresh Travels"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input id="adm-usr-phone" type="tel" inputmode="numeric" pattern="[0-9]{10}" minlength="10" maxlength="10"
                  oninput="this.value=this.value.replace(/[^0-9]/g,'').slice(0,10)" required placeholder="10-digit mobile"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input id="adm-usr-email" type="email" required placeholder="user@dailycab.co.in"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <select id="adm-usr-city" required
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
                  ${renderMaharashtraCityOptions('Shrirampur')}
                </select>
              </div>
              <div class="sm:col-span-2 lg:col-span-3">
                <label class="block text-xs font-semibold text-slate-700 mb-1.5">Initial 6-Digit PIN</label>
                <div data-otp-pin="adm-usr-pass" data-otp-size="compact"></div>
              </div>
            </div>

            <div id="adm-usr-vendor-fields" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input id="adm-usr-vname" type="text" placeholder="Vehicle Name (e.g. Maruti Ertiga AC)"
                class="px-3.5 py-2.5 rounded-xl bg-brand-greenLight/40 border border-lime-300 text-sm text-slate-900">
              <input id="adm-usr-vnum" type="text" placeholder="Vehicle Number (e.g. MH 17 AB 1234)"
                class="px-3.5 py-2.5 rounded-xl bg-brand-greenLight/40 border border-lime-300 text-sm text-slate-900">
            </div>

            <div id="adm-usr-helper-fields" class="hidden">
              <input id="adm-usr-hub" type="text" placeholder="Assigned Hub (e.g. Shrirampur Bus Stand Hub)"
                class="w-full px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-sm text-slate-900">
            </div>

            <button type="submit" class="px-5 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
              <i class="fa-solid fa-user-plus mr-1.5 text-brand-greenLight"></i> Create User Account
            </button>
          </form>
        ` : `
          <!-- Assign Role Tab (Search by Mobile Number) -->
          <div class="futuristic-card rounded-3xl p-5 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="flex-1">
                <label class="block text-xs font-bold text-brand-blueDeep mb-1">Search User by Mobile Number to Assign Role</label>
                <div class="flex items-center rounded-xl bg-slate-50 border border-blue-200 overflow-hidden focus-within:border-brand-blue">
                  <span class="px-3 py-2.5 text-xs font-bold text-slate-500 bg-slate-100 border-r border-blue-100 select-none">+91</span>
                  <input id="adm-user-phone-search" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(adminUserPhoneSearch)}"
                    oninput="handleAdminUserPhoneSearchInput(this.value)"
                    placeholder="Enter 10-digit mobile number (e.g. 9876543210)"
                    class="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm text-slate-900 outline-none">
                  <button id="adm-user-phone-clear" type="button" onclick="handleAdminUserPhoneSearchInput('')"
                    class="${adminUserPhoneSearch ? '' : 'hidden '}px-3 py-2 text-xs font-bold text-slate-500 hover:text-brand-blue">
                    Clear
                  </button>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              ${['all', 'passenger', 'vendor', 'helper', 'admin', 'superadmin'].map(r => `
                <button type="button" onclick="setAdminUserFilter('${r}')"
                  class="px-3.5 py-1.5 rounded-full text-xs font-bold capitalize transition ${
                    adminUserRoleFilter === r ? 'bg-brand-blue text-white shadow-sm' : 'bg-slate-50 border border-blue-200 text-slate-600 hover:text-brand-blue'
                  }">
                  ${r}
                </button>
              `).join('')}
            </div>
          </div>

          <div id="adm-users-results-wrap">
            ${renderAdminUsersListHtml(currentUser)}
          </div>
        `}
      </div>
    `;
  }

  window.setAdminUserFilter = function (r) {
    adminUserRoleFilter = r;
    renderApp();
  };

  window.toggleAdminCreateUserFields = function () {
    const role = document.getElementById('adm-usr-role')?.value || 'passenger';
    document.getElementById('adm-usr-vendor-fields')?.classList.toggle('hidden', role !== 'vendor');
    document.getElementById('adm-usr-helper-fields')?.classList.toggle('hidden', role !== 'helper');
  };

  window.handleAdminCreateUser = async function (e) {
    e.preventDefault();
    const actor = getCurrentUser();
    if (!actor || actor.role !== 'superadmin') {
      showToast('Only Super Admin can manage Users & Roles.', 'error');
      return;
    }
    const role = document.getElementById('adm-usr-role').value;
    const name = document.getElementById('adm-usr-name').value.trim();
    const phoneInput = document.getElementById('adm-usr-phone');
    const phone = normalizePhone(phoneInput.value);
    phoneInput.value = phone;
    const email = document.getElementById('adm-usr-email').value.trim().toLowerCase();
    const city = document.getElementById('adm-usr-city').value.trim();
    const pin = (document.getElementById('adm-usr-pass').value || '').trim();

    if (!/^\d{10}$/.test(phone)) {
      showToast('Mobile number must be exactly 10 digits.', 'error');
      phoneInput.focus();
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      showToast('Please enter all 6 digits of the numeric PIN.', 'error');
      focusIncompletePinOtp('adm-usr-pass');
      return;
    }

    const res = await Store.superAdminCreateUser(actor.id, {
      role,
      name,
      phone,
      email,
      city,
      pin,
      vehicleName: document.getElementById('adm-usr-vname')?.value.trim(),
      vehicleNumber: document.getElementById('adm-usr-vnum')?.value.trim(),
      assignedHub: document.getElementById('adm-usr-hub')?.value.trim()
    });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Failed to create user.', 'error');
      return;
    }
    state = res.state || Store.loadState();
    showToast(`Created ${role.toUpperCase()} account for ${name}!`, 'success');
    renderApp();
  };

  window.openAssignRoleModal = function (userId) {
    const actor = getCurrentUser();
    const target = state.users.find(u => u.id === userId);
    if (!target || target.role === 'superadmin') return;
    const isSuperAdmin = actor.role === 'superadmin';
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Manual Role Assignment</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">${escapeHtml(target.name)}</h3>
          <p class="text-xs text-slate-600">${escapeHtml(target.phone)} • Current: ${escapeHtml(target.role.toUpperCase())}</p>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit="confirmAssignRole(event, '${target.id}')" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Assign New Role</label>
          <select id="assign-role-select" onchange="toggleAssignRoleModalFields()"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm font-semibold text-slate-900">
            <option value="passenger" ${target.role === 'passenger' ? 'selected' : ''}>Passenger</option>
            <option value="vendor" ${target.role === 'vendor' ? 'selected' : ''}>Vendor (Fleet Partner)</option>
            <option value="helper" ${target.role === 'helper' ? 'selected' : ''}>Helper (Hub Staff)</option>
            ${isSuperAdmin ? `<option value="admin" ${target.role === 'admin' ? 'selected' : ''}>Admin (Dispatch Manager)</option>` : ''}
          </select>
        </div>

        <div id="assign-vendor-fields" class="${target.role === 'vendor' ? '' : 'hidden'} space-y-2.5">
          <input id="assign-vname" type="text" value="${escapeHtml(target.vehicleName || '')}" placeholder="Vehicle Name (e.g. Maruti Ertiga AC)"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
          <input id="assign-vnum" type="text" value="${escapeHtml(target.vehicleNumber || '')}" placeholder="Vehicle Number (e.g. MH 17 AB 1234)"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
        </div>

        <div id="assign-helper-fields" class="${target.role === 'helper' ? '' : 'hidden'}">
          <input id="assign-hub" type="text" value="${escapeHtml(target.assignedHub || '')}" placeholder="Assigned Hub (e.g. Shrirampur Stand)"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
        </div>

        <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
          Save Assigned Role
        </button>
      </form>
    `;
  };

  window.toggleAssignRoleModalFields = function () {
    const role = document.getElementById('assign-role-select')?.value || 'passenger';
    document.getElementById('assign-vendor-fields')?.classList.toggle('hidden', role !== 'vendor');
    document.getElementById('assign-helper-fields')?.classList.toggle('hidden', role !== 'helper');
  };

  window.confirmAssignRole = async function (e, userId) {
    e.preventDefault();
    const actor = getCurrentUser();
    const target = state.users.find(u => u.id === userId);
    const newRole = document.getElementById('assign-role-select').value;
    if (!actor || actor.role !== 'superadmin') {
      showToast('Only Super Admin can assign or modify roles.', 'error');
      return;
    }
    if (!target || target.role === 'superadmin') return;

    const res = await Store.superAdminAssignRole(actor.id, target.id, {
      role: newRole,
      vehicleName: document.getElementById('assign-vname')?.value.trim(),
      vehicleNumber: document.getElementById('assign-vnum')?.value.trim(),
      assignedHub: document.getElementById('assign-hub')?.value.trim()
    });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Role update failed.', 'error');
      return;
    }
    state = res.state || Store.loadState();
    closeModal();
    showToast(`${target.name} is now ${newRole.toUpperCase()}!`, 'success');
    renderApp();
  };

  window.deleteUserBySuperAdmin = async function (userId) {
    const actor = getCurrentUser();
    if (!actor || actor.role !== 'superadmin') return;
    const target = state.users.find(u => u.id === userId);
    if (!target || target.role === 'superadmin') return;
    const res = await Store.superAdminDeleteUser(actor.id, userId);
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Could not remove user.', 'error');
      return;
    }
    state = res.state || Store.loadState();
    showToast(`Removed user ${target.name}.`, 'info');
    renderApp();
  };

  window.openResetPinModal = function (userId) {
    const actor = getCurrentUser();
    if (!actor || actor.role !== 'superadmin') return;
    const target = state.users.find(u => u.id === userId);
    if (!target) return;
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Unlock &amp; Reset 6-Digit PIN</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">${escapeHtml(target.name)}</h3>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit="confirmResetUserPin(event, '${target.id}')" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">New 6-Digit PIN</label>
          <div data-otp-pin="reset-pin-val"></div>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
          Unlock Account &amp; Save PIN
        </button>
      </form>
    `;
    hydratePinOtpFields(modalCard);
    focusIncompletePinOtp('reset-pin-val');
  };

  window.confirmResetUserPin = async function (e, userId) {
    e.preventDefault();
    const actor = getCurrentUser();
    const target = state.users.find(u => u.id === userId);
    const newPin = (document.getElementById('reset-pin-val').value || '').trim();
    if (!actor || actor.role !== 'superadmin' || !target) return;
    if (!/^\d{6}$/.test(newPin)) {
      showToast('Please enter all 6 digits of the new PIN.', 'error');
      focusIncompletePinOtp('reset-pin-val');
      return;
    }
    const res = await Store.superAdminResetPin(actor.id, target.id, newPin);
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Could not reset PIN.', 'error');
      return;
    }
    state = res.state || Store.loadState();
    closeModal();
    showToast(`Account unlocked and 6-digit PIN reset for ${target.name}!`, 'success');
    renderApp();
  };

  // =========================================================
  // 5. VENDOR VIEWS & FLOWS
  // =========================================================
  function renderVendorSharedView(user) {
    const sharedBookings = state.seatBookings.filter(b => b.vendorId === user.id);

    return `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 class="font-display font-black text-2xl text-brand-blueDeep">Admin-Shared Rides &amp; Pickups</h1>
            <p class="text-xs text-slate-600">View seats shared with you by DailyCab Admin and update pickup/drop status.</p>
          </div>
          <span class="self-start px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-lime-900 text-xs font-bold">
            <i class="fa-solid fa-car mr-1.5"></i>${escapeHtml(user.vehicleName || 'Partner Vehicle')} (${escapeHtml(user.vehicleNumber || '')})
          </span>
        </div>

        ${sharedBookings.length === 0 ? `
          <div class="p-8 rounded-3xl bg-white border border-blue-200 text-center text-sm text-slate-600">
            No bookings shared with you yet. When Admin passes extra bookings to you, they will appear right here.
          </div>
        ` : `
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            ${sharedBookings.map(b => {
              const ride = state.rides.find(r => r.id === b.rideId);
              const netVendorEarn = Math.max(0, Number(b.totalAmount || 0) - Number(b.vendorSettlementToAdmin || 0));
              return `
                <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <span class="text-[11px] font-mono text-slate-600">${escapeHtml(b.id)}</span>
                      <div class="font-display font-bold text-base text-brand-blueDeep">${escapeHtml(b.passengerName)} • ${b.seats} Seat${b.seats > 1 ? 's' : ''}</div>
                      <div class="text-xs text-brand-blue font-semibold">${ride ? `${escapeHtml(ride.source)} → ${escapeHtml(ride.destination)} • ${escapeHtml(Store.formatDateLabel(ride.date))} (${escapeHtml(Store.formatTime12h(b.preferredTime))})` : ''}</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-brand-greenLight text-lime-900 border border-emerald-300">
                      ${escapeHtml((b.vendorStatus || 'accepted').replace('_', ' '))}
                    </span>
                  </div>

                  <div class="text-xs text-slate-600 space-y-1">
                    <div>Pickup: <strong class="text-slate-900">${escapeHtml(b.pickupPoint)}</strong> → Drop: <strong class="text-slate-900">${escapeHtml(b.dropPoint)}</strong></div>
                    <div>Trip Fare: <strong class="text-slate-900">${Store.formatCurrency(b.totalAmount)}</strong> • Paid to Admin: <strong class="text-lime-900">${Store.formatCurrency(b.vendorSettlementToAdmin)}</strong> • Your Net: <strong class="text-brand-blue">${Store.formatCurrency(netVendorEarn)}</strong></div>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-blue-200">
                    <a href="tel:${escapeHtml(b.passengerPhone)}" class="px-3 py-1.5 rounded-lg bg-blue-50 text-brand-blue border border-blue-200 text-xs font-bold">
                      <i class="fa-solid fa-phone mr-1"></i>Call Passenger
                    </a>
                    ${b.vendorStatus === 'accepted' ? `
                      <button type="button" onclick="vendorUpdateTripStatus('${b.id}', 'picked_up')" class="px-3 py-1.5 rounded-lg btn-cab-green text-xs font-black">
                        Mark Picked Up
                      </button>
                    ` : ''}
                    ${b.vendorStatus === 'picked_up' ? `
                      <button type="button" onclick="vendorUpdateTripStatus('${b.id}', 'dropped')" class="px-3 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-bold">
                        Mark Dropped &amp; Complete
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  window.vendorUpdateTripStatus = function (bookingId, vStatus) {
    const bk = state.seatBookings.find(b => b.id === bookingId);
    if (!bk) return;
    bk.vendorStatus = vStatus;
    if (vStatus === 'dropped') {
      bk.status = 'completed';
    }
    showToast(`Trip ${bookingId} updated to ${vStatus.replace('_', ' ')}.`, 'success');
    saveAndRender();
  };

  function renderVendorAnalyticsView(user) {
    const sharedBookings = state.seatBookings.filter(b => b.vendorId === user.id && b.status !== 'rejected');
    const seatsTransported = sharedBookings.reduce((s, b) => s + Number(b.seats || 0), 0);
    const grossFare = sharedBookings.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const paidToAdmin = sharedBookings.reduce((s, b) => s + Number(b.vendorSettlementToAdmin || 0), 0);
    const netEarned = Math.max(0, grossFare - paidToAdmin);

    return `
      <div class="space-y-6">
        <div>
          <h1 class="font-display font-black text-2xl text-brand-blueDeep">Vendor Earnings &amp; Admin Settlement</h1>
          <p class="text-xs text-slate-600">Summary of seats transported for DailyCab Admin, settlement paid, and your net earnings.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="futuristic-card rounded-2xl p-5">
            <div class="text-xs text-slate-600 mb-1">Seats Transported for Admin</div>
            <div class="font-display font-black text-3xl text-brand-blueDeep">${seatsTransported}</div>
            <div class="text-[11px] text-slate-600 mt-1">Across ${sharedBookings.length} shared booking(s)</div>
          </div>
          <div class="futuristic-card rounded-2xl p-5 bg-brand-greenLight/70 border-lime-300">
            <div class="text-xs text-lime-900 mb-1">Cost Paid to Admin</div>
            <div class="font-display font-black text-3xl text-lime-900">${Store.formatCurrency(paidToAdmin)}</div>
            <div class="text-[11px] text-lime-800 mt-1">Dispatch &amp; platform settlement</div>
          </div>
          <div class="rounded-2xl p-5 bg-brand-blue text-white shadow-lg border-b-4 border-brand-green">
            <div class="text-xs text-sky-50 mb-1">Net Vendor Earnings</div>
            <div class="font-display font-black text-3xl text-brand-greenLight">${Store.formatCurrency(netEarned)}</div>
            <div class="text-[11px] text-sky-50 mt-1">Gross ${Store.formatCurrency(grossFare)} − Settlement</div>
          </div>
        </div>

        <div class="glass-panel-dark rounded-3xl p-5 overflow-x-auto">
          <h2 class="font-display font-bold text-base text-brand-blueDeep mb-3">Settlement Ledger</h2>
          <table class="w-full text-left text-xs">
            <thead class="text-slate-600 border-b border-blue-200">
              <tr>
                <th class="py-2 pr-3">Booking</th>
                <th class="py-2 pr-3">Passenger</th>
                <th class="py-2 pr-3">Seats</th>
                <th class="py-2 pr-3">Gross Fare</th>
                <th class="py-2 pr-3">Paid to Admin</th>
                <th class="py-2">Your Net</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-blue-50 text-slate-700">
              ${sharedBookings.map(b => `
                <tr>
                  <td class="py-2.5 pr-3 font-mono">${escapeHtml(b.id)}</td>
                  <td class="py-2.5 pr-3 font-semibold text-brand-blueDeep">${escapeHtml(b.passengerName)}</td>
                  <td class="py-2.5 pr-3">${b.seats}</td>
                  <td class="py-2.5 pr-3">${Store.formatCurrency(b.totalAmount)}</td>
                  <td class="py-2.5 pr-3 text-lime-900 font-semibold">${Store.formatCurrency(b.vendorSettlementToAdmin)}</td>
                  <td class="py-2.5 font-bold text-brand-blue">${Store.formatCurrency(b.totalAmount - b.vendorSettlementToAdmin)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // =========================================================
  // 6. HELPER VIEW (Boarding & Parcel Handoff Desk)
  // =========================================================
  function renderHelperManifestView(user) {
    const activeSeats = state.seatBookings.filter(b => b.status === 'approved' || b.status === 'shared_vendor');
    const activeParcels = state.parcelBookings.filter(p => p.status === 'approved' || p.status === 'in_transit');

    return `
      <div class="space-y-6">
        <div>
          <h1 class="font-display font-black text-2xl text-brand-blueDeep">Dispatch Helper Manifest</h1>
          <p class="text-xs text-slate-600">Hub: ${escapeHtml(user.assignedHub || user.city)} • Verify passenger boarding and parcel handoffs.</p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
            <h2 class="font-display font-bold text-base text-brand-blue">Passengers to Board (${activeSeats.length})</h2>
            ${activeSeats.map(b => `
              <div class="p-3 rounded-xl bg-blue-50/50 border border-blue-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div class="font-bold text-brand-blueDeep">${escapeHtml(b.passengerName)} (${b.seats} Seats)</div>
                  <div class="text-slate-600">${escapeHtml(b.pickupPoint)} • ${escapeHtml(Store.formatTime12h(b.preferredTime))}</div>
                </div>
                <button type="button" onclick="helperMarkBoarded('${b.id}')" class="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-bold">
                  Mark Boarded
                </button>
              </div>
            `).join('') || '<p class="text-xs text-slate-600">All passengers boarded.</p>'}
          </div>

          <div class="glass-panel-dark rounded-2xl p-4 space-y-3">
            <h2 class="font-display font-bold text-base text-lime-900">Parcels to Handle (${activeParcels.length})</h2>
            ${activeParcels.map(p => `
              <div class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div class="font-bold text-brand-blueDeep">${escapeHtml(p.id)} • ${escapeHtml(p.parcelType)}</div>
                  <div class="text-slate-600">${escapeHtml(p.source)} → ${escapeHtml(p.destination)}</div>
                </div>
                <button type="button" onclick="adminUpdateParcelStatus('${p.id}', '${p.status === 'approved' ? 'in_transit' : 'delivered'}')"
                  class="px-3 py-1.5 rounded-lg btn-cab-green font-black">
                  ${p.status === 'approved' ? 'Mark Loaded' : 'Mark Handed Over'}
                </button>
              </div>
            `).join('') || '<p class="text-xs text-slate-600">No pending parcels.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  window.helperMarkBoarded = function (bookingId) {
    const bk = state.seatBookings.find(b => b.id === bookingId);
    if (!bk) return;
    bk.status = 'completed';
    bk.adminNote = 'Boarded and verified by hub helper.';
    showToast(`Passenger ${bk.passengerName} marked boarded!`, 'success');
    saveAndRender();
  };

  // =========================================================
  // 7. SHARED SETTINGS, EDIT PROFILE, DELETE PROFILE, POLICIES, VERSION
  // =========================================================
  function renderSettingsView(user) {
    return `
      <div class="space-y-5 max-w-2xl">
        <div>
          <h1 class="font-display font-black text-2xl text-brand-blueDeep">Settings</h1>
          <p class="text-xs text-slate-600">Manage your profile, account security, policies, and app info.</p>
        </div>

        <!-- Account & Profile Navigation Rows -->
        <div class="futuristic-card rounded-3xl p-5 sm:p-6 divide-y divide-blue-100 text-sm">
          <button type="button" onclick="openEditProfileModal()" class="w-full py-3.5 first:pt-1 flex items-center justify-between text-left hover:text-brand-blue transition">
            <span class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center shrink-0">
                <i class="fa-solid fa-user-pen"></i>
              </span>
              <span class="min-w-0">
                <span class="block font-display font-bold text-brand-blueDeep">Edit Profile</span>
                <span class="block text-xs text-slate-500 truncate">${escapeHtml(user.name)} • ${escapeHtml(user.phone)}</span>
              </span>
            </span>
            <i class="fa-solid fa-chevron-right text-xs text-slate-400 shrink-0"></i>
          </button>

          <button type="button" onclick="openAccountModal()" class="w-full py-3.5 flex items-center justify-between text-left hover:text-brand-blue transition">
            <span class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-user-shield"></i>
              </span>
              <span class="min-w-0">
                <span class="block font-display font-bold text-brand-blueDeep">Account</span>
                <span class="block text-xs text-slate-500 truncate">Change PIN, Logout, Delete Account</span>
              </span>
            </span>
            <i class="fa-solid fa-chevron-right text-xs text-slate-400 shrink-0"></i>
          </button>

          <button type="button" onclick="openNotificationsScreen()" class="w-full py-3.5 flex items-center justify-between text-left hover:text-brand-blue transition">
            <span class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <i class="fa-solid fa-bell"></i>
              </span>
              <span class="min-w-0">
                <span class="block font-display font-bold text-brand-blueDeep">Notifications &amp; Offers</span>
                <span class="block text-xs text-slate-500 truncate">View trip updates and personalized offers</span>
              </span>
            </span>
            <i class="fa-solid fa-chevron-right text-xs text-slate-400 shrink-0"></i>
          </button>

          <button type="button" onclick="triggerShareAppIntent()" class="w-full py-3.5 last:pb-1 flex items-center justify-between text-left hover:text-brand-blue transition">
            <span class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-xl bg-sky-50 text-brand-blue flex items-center justify-center shrink-0">
                <i class="fa-solid fa-share-nodes"></i>
              </span>
              <span class="min-w-0">
                <span class="block font-display font-bold text-brand-blueDeep">Share App</span>
                <span class="block text-xs text-slate-500 truncate">Share DailyCab with a contact using auto-filled invite</span>
              </span>
            </span>
            <i class="fa-solid fa-chevron-right text-xs text-slate-400 shrink-0"></i>
          </button>
        </div>

        <!-- Policies & App Version -->
        <div class="glass-panel-dark rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 class="font-display font-bold text-lg text-brand-blueDeep flex items-center gap-2">
            <i class="fa-solid fa-file-shield text-brand-blue"></i> Policies &amp; Application Info
          </h2>
          <div class="divide-y divide-blue-100 text-sm">
            <button type="button" onclick="openPolicyModal('privacy')" class="w-full py-3 flex items-center justify-between text-left hover:text-brand-blue transition">
              <span><i class="fa-solid fa-shield-halved w-5 text-brand-blue"></i> Privacy Policy <span class="text-xs text-slate-600 ml-1">(/policy/privacy)</span></span>
              <i class="fa-solid fa-chevron-right text-xs text-slate-600"></i>
            </button>
            <button type="button" onclick="openPolicyModal('about')" class="w-full py-3 flex items-center justify-between text-left hover:text-brand-blue transition">
              <span><i class="fa-solid fa-circle-info w-5 text-brand-blue"></i> About Us <span class="text-xs text-slate-600 ml-1">(/policy/about)</span></span>
              <i class="fa-solid fa-chevron-right text-xs text-slate-600"></i>
            </button>
            <button type="button" onclick="openPolicyModal('terms')" class="w-full py-3 flex items-center justify-between text-left hover:text-brand-blue transition">
              <span><i class="fa-solid fa-file-contract w-5 text-emerald-600"></i> Terms of Service <span class="text-xs text-slate-600 ml-1">(/policy/terms)</span></span>
              <i class="fa-solid fa-chevron-right text-xs text-slate-600"></i>
            </button>
            <div class="py-3 flex items-center justify-between text-xs text-slate-600">
              <span><i class="fa-solid fa-code-branch w-5 text-brand-blue"></i> App Version &amp; Build</span>
              <span class="font-mono font-bold text-brand-blue">v${Store.APP_META.version} (Build ${Store.APP_META.buildNumber})</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.openEditProfileModal = function () {
    const user = getCurrentUser();
    if (!user) return;
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <form onsubmit="handleSaveProfile(event)" class="space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Profile</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Edit Profile</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input id="prof-name" type="text" required value="${escapeHtml(user.name)}"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <input id="prof-phone" type="tel" readonly disabled value="${escapeHtml(user.phone)}"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-500 cursor-not-allowed">
            <span class="block text-[10px] text-slate-500 mt-0.5">Verified mobile number cannot be changed.</span>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input id="prof-email" type="email" required value="${escapeHtml(user.email)}"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">City</label>
            <select id="prof-city" required
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              ${renderMaharashtraCityOptions(user.city || '')}
            </select>
          </div>
          ${user.role === 'vendor' ? `
            <div>
              <label class="block text-xs font-semibold text-lime-900 mb-1">Vehicle Name</label>
              <input id="prof-vname" type="text" value="${escapeHtml(user.vehicleName || '')}"
                class="w-full px-3.5 py-2.5 rounded-xl bg-brand-greenLight border border-lime-300 text-sm text-slate-900">
            </div>
            <div>
              <label class="block text-xs font-semibold text-lime-900 mb-1">Vehicle Number</label>
              <input id="prof-vnum" type="text" value="${escapeHtml(user.vehicleNumber || '')}"
                class="w-full px-3.5 py-2.5 rounded-xl bg-brand-greenLight border border-lime-300 text-sm text-slate-900">
            </div>
          ` : ''}
        </div>

        <div class="flex items-center gap-3 pt-1">
          <button type="button" onclick="closeModal()" class="flex-1 py-2.5 rounded-xl bg-blue-50 text-xs font-bold text-brand-blue">Cancel</button>
          <button type="submit" class="flex-1 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">Save Profile</button>
        </div>
      </form>
    `;
  };

  window.openAccountModal = function () {
    const user = getCurrentUser();
    if (!user) return;
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="space-y-5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Security &amp; Session</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">Account</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <!-- Change 6-Digit PIN -->
        <form onsubmit="handleChangeMyPin(event)" class="space-y-3.5 pb-4 border-b border-blue-100">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-600">Change 6-Digit PIN</div>
          <div class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">Current 6-Digit PIN</label>
              <div data-otp-pin="set-current-pin" data-otp-size="compact"></div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">New 6-Digit PIN</label>
              <div data-otp-pin="set-new-pin" data-otp-size="compact"></div>
            </div>
          </div>
          <div id="set-pin-error" class="hidden p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"></div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-brand-blue hover:bg-brand-blueDark text-white font-bold text-xs uppercase tracking-wider transition">
            Update PIN
          </button>
        </form>

        <!-- Logout -->
        <div class="flex items-center justify-between gap-3 pb-4 border-b border-blue-100">
          <div>
            <h4 class="font-display font-bold text-sm text-brand-blueDeep">Sign Out</h4>
            <p class="text-xs text-slate-500">Sign out of your session on this device.</p>
          </div>
          <button type="button" onclick="closeModal(); handleLogout();"
            class="shrink-0 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm shadow-red-600/20 font-bold text-xs uppercase tracking-wider transition inline-flex items-center gap-1.5">
            <i class="fa-solid fa-right-from-bracket"></i>Logout
          </button>
        </div>

        <!-- Delete Account -->
        ${user.role !== 'superadmin' ? `
          <div class="rounded-2xl p-4 bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
            <div>
              <h4 class="font-display font-bold text-sm text-rose-800">Delete Account</h4>
              <p class="text-xs text-rose-700/80">Permanently remove your DailyCab account.</p>
            </div>
            <button type="button" onclick="openDeleteProfileModal()"
              class="shrink-0 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold text-xs uppercase tracking-wider transition">
              Delete
            </button>
          </div>
        ` : `
          <div class="rounded-2xl p-3.5 bg-blue-50 border border-blue-200 text-xs text-brand-blueDeep">
            <strong>Super Admin Protection:</strong> The primary Super Admin account cannot be self-deleted.
          </div>
        `}
      </div>
    `;
    hydratePinOtpFields(modalCard);
  };

  function getShareAppPayload() {
    const cfg = (state && state.backendConfig) || {};
    const title = String(cfg.shareAppTitle || 'DailyCab — Daily Cab & Parcel App').trim() || 'DailyCab — Daily Cab & Parcel App';
    const text = String(
      cfg.shareAppMessage ||
      'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab: https://dailycab.co.in'
    ).trim();
    return { title, text };
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopyText(text));
    }
    return Promise.resolve(fallbackCopyText(text));
  }

  function fallbackCopyText(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  window.triggerShareAppIntent = async function () {
    const user = getCurrentUser();
    if (!user) return;
    const payload = getShareAppPayload();
    try {
      if (window.DailyCabNativeBridge && typeof window.DailyCabNativeBridge.shareApp === 'function') {
        window.DailyCabNativeBridge.shareApp(JSON.stringify(payload));
        return;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
        window.AndroidBridge.shareText(payload.text);
        return;
      }
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.DailyCabNative) {
        window.webkit.messageHandlers.DailyCabNative.postMessage({ type: 'share', ...payload });
        return;
      }
      if (navigator.share && typeof navigator.share === 'function') {
        await navigator.share({ title: payload.title, text: payload.text });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const copied = await copyTextToClipboard(payload.text);
    showToast(
      copied
        ? 'Share message copied to clipboard. Select a contact app to paste & send!'
        : 'Device share sheet is unavailable in this browser.',
      copied ? 'info' : 'error'
    );
  };

  window.handleChangeMyPin = async function (e) {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user || !Store.changeMyPin) return;
    const currentPin = (document.getElementById('set-current-pin')?.value || '').trim();
    const newPin = (document.getElementById('set-new-pin')?.value || '').trim();
    const errEl = document.getElementById('set-pin-error');

    if (!/^\d{6}$/.test(currentPin)) {
      if (errEl) {
        errEl.textContent = 'Please enter all 6 digits of your current PIN.';
        errEl.classList.remove('hidden');
      }
      focusIncompletePinOtp('set-current-pin');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      if (errEl) {
        errEl.textContent = 'Please enter all 6 digits for your new PIN.';
        errEl.classList.remove('hidden');
      }
      focusIncompletePinOtp('set-new-pin');
      return;
    }
    if (errEl) errEl.classList.add('hidden');

    const res = await Store.changeMyPin(user.id, currentPin, newPin);
    if (!res || !res.ok) {
      if (errEl) {
        errEl.textContent = (res && res.error) || 'Failed to update PIN.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (res.state) state = res.state;
    setPinOtpValue('set-current-pin', '');
    setPinOtpValue('set-new-pin', '');
    closeModal();
    showToast('6-digit PIN updated successfully!', 'success');
  };

  window.handleSaveProfile = async function (e) {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user) return;
    const res = await Store.updateMyProfile(user.id, {
      name: document.getElementById('prof-name').value.trim(),
      phone: user.phone,
      email: document.getElementById('prof-email').value.trim(),
      city: document.getElementById('prof-city').value.trim(),
      vehicleName: user.role === 'vendor' ? (document.getElementById('prof-vname')?.value.trim() || user.vehicleName) : undefined,
      vehicleNumber: user.role === 'vendor' ? (document.getElementById('prof-vnum')?.value.trim() || user.vehicleNumber) : undefined
    });
    if (res && res.state) state = res.state;
    closeModal();
    showToast('Profile updated successfully!', 'success');
    renderApp();
  };

  window.openDeleteProfileModal = function () {
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-display font-bold text-xl text-rose-700">Confirm Profile Deletion</h3>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <p class="text-xs text-slate-600 leading-relaxed">
          Are you sure you want to permanently delete your profile? You will be signed out immediately and your account credentials will be removed.
        </p>
        <div class="flex items-center gap-3">
          <button type="button" onclick="closeModal()" class="flex-1 py-2.5 rounded-xl bg-blue-50 text-xs font-bold text-brand-blue">Cancel</button>
          <button type="button" onclick="confirmDeleteProfile()" class="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white">Yes, Delete My Profile</button>
        </div>
      </div>
    `;
  };

  window.confirmDeleteProfile = async function () {
    const user = getCurrentUser();
    if (!user) return;
    const res = await Store.deleteMyProfile(user.id);
    if (res && res.state) state = res.state;
    closeModal();
    showToast('Your profile has been deleted.', 'info');
    renderApp();
  };

  window.openPolicyModal = function (policyKey) {
    const policies = {
      privacy: {
        title: 'Privacy Policy',
        url: 'https://dailycab.co.in/privacy-policy',
        body: [
          'DailyCab collects your name, mobile number, optional email, and pickup/drop locations solely to coordinate cab rides, parcel transit, and partner vendor dispatch.',
          'Your 6-digit login PIN is cryptographically protected, and your contact details are shared strictly with the assigned DailyCab dispatch admin, hub helper, or verified partner vendor fulfilling your trip.',
          'We do not sell personal data to third parties. You may update or permanently delete your profile anytime from Settings > Delete Profile, or contact +91 9529657004 / support@dailycab.co.in.'
        ]
      },
      about: {
        title: 'About DailyCab',
        url: 'https://dailycab.co.in/about',
        body: [
          'DailyCab (Daily Pune Cab) connects daily commuters, families, and parcel senders across Shrirampur, Sangamner, Rahuri, Ahilyanagar, and Pune.',
          'Services include daily AC seat-sharing, door-to-door private Sedans & SUVs, Pune Airport transfers, and scheduled intercity parcel transit via our unified dispatch network.',
          `Support Helpline: ${Store.APP_META.supportPhone} • Email: ${Store.APP_META.supportEmail} • Website: https://dailycab.co.in`
        ]
      },
      terms: {
        title: 'Terms & Conditions',
        url: 'https://dailycab.co.in/terms',
        body: [
          'Seat bookings and parcel requests are subject to scheduled vehicle availability and admin confirmation. Passengers should arrive at pickup points 10 minutes prior to departure.',
          'During high-demand slots, confirmed overflow bookings may be served by verified DailyCab partner vendors at the agreed fare.',
          'Parcel bookings must comply with prohibited-item guidelines (no illegal, hazardous, or flammable items). Cancellations/refunds apply per dispatch policy; governed by Indian law in Maharashtra.'
        ]
      }
    };

    const p = policies[policyKey] || policies.about;
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] font-mono text-brand-blue">${escapeHtml(p.url)}</span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">${escapeHtml(p.title)}</h3>
          </div>
          <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="space-y-2.5 text-xs text-slate-600 leading-relaxed">
          ${p.body.map(line => `<p>${escapeHtml(line)}</p>`).join('')}
        </div>
        <div class="pt-2 border-t border-blue-200 flex items-center justify-between text-[11px] text-slate-600">
          <span>DailyCab v${Store.APP_META.version}</span>
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl btn-bio-electric text-white font-bold">Close</button>
        </div>
      </div>
    `;
  };

  window.closeModal = function (forceClose = false) {
    if (isForceUpdateBlocked && !forceClose) return;
    const modalRoot = document.getElementById('modal-root');
    modalRoot.classList.add('hidden');
    modalRoot.classList.remove('flex');
  };

  window.dismissSoftUpdateModal = function () {
    softUpdateDismissedThisSession = true;
    closeModal(true);
  };

  window.bypassForceUpdateForSuperAdmin = function () {
    const user = getCurrentUser();
    if (!user || user.role !== 'superadmin') return;
    isForceUpdateBlocked = false;
    closeModal(true);
    navigateTo('rules');
  };

  window.renderAppUpdateModal = function (appCfg) {
    if (!appCfg) return;
    const targetPlat = String(appCfg.platform || 'web').trim().toLowerCase();
    if (targetPlat !== 'android' && targetPlat !== 'ios') return;
    if (appCfg.updateType === 'none') return;
    if (appCfg.updateType === 'soft' && softUpdateDismissedThisSession) return;

    const isForce = appCfg.updateType === 'force' || Boolean(appCfg.forceUpdate);
    isForceUpdateBlocked = isForce;

    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    if (!modalRoot || !modalCard) return;
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    const isIosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const storeUrl = escapeHtml(
      isIosDevice
        ? (appCfg.iosStoreUrl || appCfg.storeUrl || appCfg.updateUrl || 'https://apps.apple.com/app/dailycab')
        : (appCfg.androidStoreUrl || appCfg.storeUrl || appCfg.updateUrl || 'https://play.google.com/store/apps/details?id=in.co.dailycab')
    );

    modalCard.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-start gap-3">
          <div class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${isForce ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-brand-blue'}">
            <i class="fa-solid ${isForce ? 'fa-triangle-exclamation' : 'fa-arrow-up-from-bracket'} text-lg"></i>
          </div>
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider ${isForce ? 'text-rose-700' : 'text-brand-blue'}">
              ${isForce ? 'Update Required' : 'App Update Notice'}
            </span>
            <h3 class="font-display font-bold text-xl text-brand-blueDeep">
              ${isForce ? 'Please Update DailyCab' : 'New App Update Available'}
            </h3>
          </div>
        </div>

        <p class="text-sm text-slate-700 leading-relaxed">
          ${escapeHtml(appCfg.updateMessage || 'You need to update the DailyCab application to the latest version.')}
        </p>

        ${isForce ? `
          <a href="${storeUrl}" target="_blank" rel="noopener noreferrer"
            class="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider text-center inline-flex items-center justify-center gap-2">
            <i class="fa-solid fa-download"></i>
            <span>Update</span>
          </a>
        ` : `
          <button type="button" onclick="dismissSoftUpdateModal()"
            class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider text-center">
            OK
          </button>
        `}
      </div>
    `;
  };

  window.renderApp = renderApp;
  window.renderSeatBookingModal = renderSeatBookingModal;
  window.renderParcelBookingModal = renderParcelBookingModal;

  function applyAndroidDeviceAccount(payload, forceOverwrite = false) {
    if (!payload || typeof payload !== 'object') return;
    const emailEl = document.getElementById('reg-email');
    const nameEl = document.getElementById('reg-name');
    const phoneEl = document.getElementById('auth-phone') || document.getElementById('reg-phone');
    const cityEl = document.getElementById('reg-city');
    const badgeEl = document.getElementById('reg-email-device-badge');

    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) && emailEl && (forceOverwrite || !emailEl.value.trim())) {
      emailEl.value = cleanEmail;
      if (badgeEl) badgeEl.classList.remove('hidden');
    }
    if (payload.name && nameEl && (forceOverwrite || !nameEl.value.trim())) {
      nameEl.value = String(payload.name).trim();
    }
    if (payload.phone && phoneEl && (forceOverwrite || !phoneEl.value.trim())) {
      phoneEl.value = String(payload.phone).trim();
    }
    if (payload.city && cityEl && (forceOverwrite || !cityEl.value.trim())) {
      hydrateCitySelect(cityEl, String(payload.city).trim());
    }
  }

  function detectAndroidDeviceAccount() {
    if (window.__DAILYCAB_DEVICE_ACCOUNT__) {
      applyAndroidDeviceAccount(window.__DAILYCAB_DEVICE_ACCOUNT__);
    }

    const bridges = [window.DailyCabAndroid, window.AndroidBridge];
    for (const bridge of bridges) {
      if (!bridge) continue;
      try {
        if (typeof bridge.getDeviceAccount === 'function') {
          const raw = bridge.getDeviceAccount();
          applyAndroidDeviceAccount(typeof raw === 'string' ? JSON.parse(raw) : raw);
        } else if (typeof bridge.getSignedInEmail === 'function') {
          applyAndroidDeviceAccount({ email: bridge.getSignedInEmail() });
        }
      } catch (err) {
        // Ignore bridge access errors in regular browsers
      }
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const paramEmail = params.get('device_email') || params.get('email');
      if (paramEmail) {
        applyAndroidDeviceAccount({
          email: paramEmail,
          name: params.get('device_name') || '',
          phone: params.get('device_phone') || '',
          city: params.get('device_city') || ''
        });
      }
    } catch (err) {
      // Ignore URL parse errors
    }
  }

  let latestNotificationData = { unreadCount: 0, notifications: [], devices: [] };
  let seenNotificationIds = new Set();
  const pendingReadNotificationIds = new Set();
  let notifiedInitUserId = null;
  let lastSyncedNotifAt = 0;
  let registeredPushTokenKey = '';
  let pendingNativePushPayload = null;

  function updateNotificationBadge(count) {
    const badge = document.getElementById('header-notif-badge');
    if (!badge) return;
    const n = Number(count || 0);
    if (n > 0) {
      badge.textContent = n > 99 ? '99+' : String(n);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function triggerNativeOrBrowserAlert(notif) {
    if (!notif) return;
    showToast(`${notif.title}: ${notif.body}`, 'info');

    const bridges = [window.DailyCabAndroid, window.AndroidBridge];
    for (const bridge of bridges) {
      if (!bridge) continue;
      try {
        if (typeof bridge.showLocalNotification === 'function') {
          bridge.showLocalNotification(notif.title, notif.body, JSON.stringify(notif.data || {}));
        } else if (typeof bridge.onPushNotification === 'function') {
          bridge.onPushNotification(notif.title, notif.body, JSON.stringify(notif.data || {}));
        }
      } catch (e) {}
    }

    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(notif.title, { body: notif.body });
      }
    } catch (e) {}
  }

  async function syncNotifications(force = false) {
    const user = getCurrentUser();
    if (!user || !Store.listNotifications) return;
    const now = Date.now();
    if (!force && now - lastSyncedNotifAt < 3000) return;
    lastSyncedNotifAt = now;

    const res = await Store.listNotifications(user.id, 30);
    if (!res || !res.ok) return;

    const list = (Array.isArray(res.notifications) ? res.notifications : []).map(item => {
      if (pendingReadNotificationIds.has(item.id)) {
        if (item.isRead) {
          pendingReadNotificationIds.delete(item.id);
          return item;
        }
        return { ...item, isRead: true };
      }
      return item;
    });
    const isInitialForUser = notifiedInitUserId !== user.id;

    if (isInitialForUser) {
      notifiedInitUserId = user.id;
      seenNotificationIds = new Set(list.map(n => n.id));
    } else {
      list.slice().reverse().forEach(n => {
        if (!seenNotificationIds.has(n.id)) {
          seenNotificationIds.add(n.id);
          if (!n.isRead) {
            triggerNativeOrBrowserAlert(n);
          }
        }
      });
    }

    const effectiveUnreadCount = list.some(n => pendingReadNotificationIds.has(n.id))
      ? list.filter(n => !n.isRead).length
      : Number(res.unreadCount || 0);

    latestNotificationData = {
      unreadCount: effectiveUnreadCount,
      notifications: list,
      devices: Array.isArray(res.devices) ? res.devices : []
    };
    updateNotificationBadge(latestNotificationData.unreadCount);
  }

  async function detectAndRegisterMobilePushToken(user) {
    if (!user || !Store.registerPushToken) return;
    let payload = pendingNativePushPayload;

    if (!payload && window.__DAILYCAB_PUSH_TOKEN__) {
      const p = window.__DAILYCAB_PUSH_TOKEN__;
      payload = typeof p === 'string' ? { token: p, platform: 'android', provider: 'fcm' } : p;
    }

    if (!payload) {
      const bridges = [window.DailyCabAndroid, window.AndroidBridge];
      for (const bridge of bridges) {
        if (!bridge) continue;
        try {
          if (typeof bridge.getFcmToken === 'function') {
            const t = bridge.getFcmToken();
            if (t) {
              payload = { token: t, platform: 'android', provider: 'fcm', deviceLabel: 'Android App' };
              break;
            }
          } else if (typeof bridge.getPushToken === 'function') {
            const raw = bridge.getPushToken();
            if (raw) {
              payload = typeof raw === 'string' && raw.trim().startsWith('{')
                ? JSON.parse(raw)
                : { token: String(raw), platform: 'android', provider: 'fcm', deviceLabel: 'Mobile App' };
              break;
            }
          }
        } catch (e) {}
      }
    }

    if (!payload) {
      try {
        const params = new URLSearchParams(window.location.search);
        const fcm = params.get('fcm_token') || params.get('expo_token');
        if (fcm) {
          payload = {
            token: fcm,
            platform: params.get('expo_token') ? 'expo' : (params.get('platform') || 'android'),
            provider: params.get('expo_token') ? 'expo' : 'fcm',
            deviceLabel: params.get('device_label') || 'Mobile App'
          };
        }
      } catch (e) {}
    }

    if (!payload || !payload.token) return;
    const key = `${user.id}:${String(payload.token).trim()}`;
    if (registeredPushTokenKey === key) return;

    const res = await Store.registerPushToken(
      user.id,
      payload.token,
      payload.platform || 'android',
      payload.provider || 'fcm',
      payload.deviceLabel || 'DailyCab Mobile App'
    );
    if (res && res.ok) {
      registeredPushTokenKey = key;
      pendingNativePushPayload = null;
    }
  }

  let notificationFilter = 'all';
  let activePromoOffer = null;

  function isOfferNotification(n) {
    const et = String(n?.eventType || '').toLowerCase();
    return et === 'offer_promo' || et === 'promo_offer' || Boolean(n?.data && n.data.promoCode);
  }

  function formatNotificationTimestamp(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function getNotificationTargetMeta(user, n) {
    const et = String(n?.eventType || '').toLowerCase();
    const role = user?.role || 'passenger';
    const dataTab = String(n?.data?.targetTab || '').trim();
    const isOffer = isOfferNotification(n);

    if (isOffer) {
      const tab = role === 'passenger'
        ? (dataTab === 'parcel' ? 'parcel' : 'search')
        : getDefaultTabForRole(role);
      return { tab, ctaLabel: tab === 'parcel' ? 'Claim on Parcel Booking' : 'View Offer & Book Ride' };
    }
    if (et.includes('parcel')) {
      if (role === 'passenger') return { tab: 'bookings', ctaLabel: 'View My Parcels' };
      if (role === 'admin' || role === 'superadmin') return { tab: 'requests', subFilter: 'parcels', ctaLabel: 'Open Parcel Requests' };
      if (role === 'vendor') return { tab: 'shared', ctaLabel: 'View Assigned Trips' };
      if (role === 'helper') return { tab: 'manifest', ctaLabel: 'Open Hub Manifest' };
    }
    if (et.includes('vendor')) {
      if (role === 'vendor') return { tab: 'shared', ctaLabel: 'Open Shared Rides' };
      if (role === 'admin' || role === 'superadmin') return { tab: 'requests', ctaLabel: 'Review Bookings' };
    }
    if (et.includes('seat') || et.includes('booking')) {
      if (role === 'passenger') return { tab: 'bookings', ctaLabel: 'View My Trips' };
      if (role === 'admin' || role === 'superadmin') return { tab: 'requests', ctaLabel: 'Review Booking Requests' };
      if (role === 'vendor') return { tab: 'shared', ctaLabel: 'View Shared Rides' };
      if (role === 'helper') return { tab: 'manifest', ctaLabel: 'Open Manifest' };
    }
    if (dataTab) {
      return { tab: dataTab, ctaLabel: 'Open Screen' };
    }
    const def = getDefaultTabForRole(role);
    return { tab: def, ctaLabel: 'Go to Dashboard' };
  }

  function renderNotificationsView(user) {
    const allList = Array.isArray(latestNotificationData.notifications) ? latestNotificationData.notifications : [];
    const unreadCount = allList.filter(n => !n.isRead).length;
    const readCount = allList.length - unreadCount;
    const isAdmin = user && (user.role === 'admin' || user.role === 'superadmin');
    const browserPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

    const filtered = allList.filter(n => {
      if (notificationFilter === 'unread') return !n.isRead;
      if (notificationFilter === 'read') return Boolean(n.isRead);
      if (notificationFilter === 'offers') return isOfferNotification(n);
      if (notificationFilter === 'updates') return !isOfferNotification(n);
      return true;
    });

    const filters = [
      { id: 'all', label: `All (${allList.length})` },
      { id: 'unread', label: `Unread (${unreadCount})` },
      { id: 'read', label: `Read (${readCount})` },
      { id: 'offers', label: 'Offers' },
      { id: 'updates', label: 'Trips & Updates' }
    ];

    return `
      <div class="space-y-5 max-w-3xl">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <button type="button" onclick="navigateTo('${getDefaultTabForRole(user.role)}')"
              class="w-9 h-9 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-brand-blueDeep flex items-center justify-center shrink-0 transition"
              title="Back">
              <i class="fa-solid fa-arrow-left text-sm"></i>
            </button>
            <div>
              <h1 class="font-display font-black text-2xl text-brand-blueDeep flex items-center gap-2">
                <span>Notifications</span>
                ${unreadCount > 0 ? `<span class="px-2.5 py-0.5 rounded-full bg-brand-green text-brand-blueDeep text-xs font-black">${unreadCount} New</span>` : ''}
              </h1>
              <p class="text-xs text-slate-600">Tap any notification to jump directly to the relevant screen.</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${isAdmin ? `
              <button type="button" onclick="openSendOfferModal()"
                class="px-3.5 py-2 rounded-xl btn-cab-green text-xs font-black inline-flex items-center gap-1.5">
                <i class="fa-solid fa-gift"></i><span>Send Offer</span>
              </button>
            ` : ''}
            ${unreadCount > 0 ? `
              <button type="button" onclick="handleMarkAllNotificationsRead()"
                class="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-brand-blue">
                Mark all read
              </button>
            ` : ''}
          </div>
        </div>

        ${browserPerm === 'default' ? `
          <div class="rounded-2xl p-3.5 bg-blue-50 border border-blue-200 flex items-center justify-between gap-3 flex-wrap">
            <div class="text-xs text-brand-blueDeep">
              <strong>Turn on instant alerts</strong> so you never miss ride confirmations or exclusive offers.
            </div>
            <button type="button" onclick="handleRequestBrowserNotifications()"
              class="px-3.5 py-1.5 rounded-xl btn-bio-electric text-xs font-bold">
              Allow Notifications
            </button>
          </div>
        ` : ''}

        <div class="flex flex-wrap gap-2">
          ${filters.map(f => `
            <button type="button" onclick="notificationFilter='${f.id}'; renderApp();"
              class="px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                notificationFilter === f.id
                  ? 'bg-brand-blue text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:text-brand-blue border border-blue-200'
              }">
              ${escapeHtml(f.label)}
            </button>
          `).join('')}
        </div>

        <div class="space-y-3">
          ${filtered.length === 0 ? `
            <div class="futuristic-card rounded-3xl p-8 text-center space-y-2">
              <div class="w-12 h-12 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center mx-auto text-xl">
                <i class="fa-regular fa-bell"></i>
              </div>
              <div class="font-display font-bold text-base text-brand-blueDeep">You're all caught up</div>
              <p class="text-xs text-slate-500 max-w-sm mx-auto">
                Ride confirmations, parcel status updates, and special offers available for your account will appear here.
              </p>
            </div>
          ` : filtered.map(n => {
            const isOffer = isOfferNotification(n);
            const isParcel = String(n.eventType || '').toLowerCase().includes('parcel');
            const meta = getNotificationTargetMeta(user, n);
            const promoCode = n?.data?.promoCode || (isOffer ? n.referenceId : '');
            const timeLabel = formatNotificationTimestamp(n.createdAt);

            return `
              <div role="button" tabindex="0" onclick="handleNotificationClick('${escapeHtml(n.id)}')"
                onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();handleNotificationClick('${escapeHtml(n.id)}');}"
                class="w-full text-left rounded-2xl p-4 border transition cursor-pointer flex items-start gap-3.5 hover:border-brand-blue hover:shadow-sm ${
                  isOffer
                    ? (n.isRead ? 'bg-amber-50/40 border-amber-200 opacity-85' : 'bg-gradient-to-r from-emerald-50 to-amber-50 border-emerald-300 border-l-4 border-l-brand-green shadow-sm')
                    : (n.isRead ? 'bg-white border-blue-100 opacity-85' : 'bg-blue-50/70 border-blue-300 border-l-4 border-l-brand-blue shadow-sm')
                }">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  isOffer
                    ? 'bg-brand-green text-brand-blueDeep'
                    : isParcel
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-blue-100 text-brand-blue'
                }">
                  <i class="fa-solid ${isOffer ? 'fa-gift' : isParcel ? 'fa-box-open' : 'fa-car-side'}"></i>
                </div>

                <div class="flex-1 min-w-0 space-y-1">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-display ${n.isRead ? 'font-semibold text-slate-700' : 'font-bold text-brand-blueDeep'} text-sm">${escapeHtml(n.title)}</span>
                      ${isOffer ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">Offer</span>' : ''}
                      ${!n.isRead
                        ? '<span class="px-2 py-0.5 rounded-full bg-brand-blue text-white text-[10px] font-bold">Unread</span>'
                        : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold inline-flex items-center gap-1"><i class="fa-solid fa-check text-[9px] text-emerald-600"></i>Read</span>'}
                    </div>
                    ${timeLabel ? `<span class="text-[11px] text-slate-400 shrink-0">${escapeHtml(timeLabel)}</span>` : ''}
                  </div>

                  <p class="text-xs ${n.isRead ? 'text-slate-600' : 'text-slate-800'} leading-relaxed">${escapeHtml(n.body)}</p>

                  <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <div class="flex items-center gap-2 flex-wrap">
                      ${promoCode ? `<span class="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 font-mono text-[11px] font-bold text-emerald-900">Code: ${escapeHtml(promoCode)}</span>` : ''}
                      ${!n.isRead ? `
                        <button type="button" onclick="event.stopPropagation(); handleMarkSingleNotificationRead('${escapeHtml(n.id)}')"
                          class="px-2.5 py-0.5 rounded-lg bg-white hover:bg-blue-50 border border-blue-200 text-[11px] font-bold text-brand-blue transition">
                          Mark read
                        </button>
                      ` : ''}
                    </div>
                    <span class="text-[11px] font-bold text-brand-blue inline-flex items-center gap-1">
                      <span>View &amp; Open</span>
                      <i class="fa-solid fa-chevron-right text-[10px]"></i>
                    </span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  window.openNotificationsScreen = async function () {
    const user = getCurrentUser();
    if (!user) return;
    closeModal(true);
    await syncNotifications(true);
    navigateTo('notifications');
  };

  window.openNotificationsModal = window.openNotificationsScreen;

  async function markNotificationReadLocallyAndPersist(user, notificationId = null) {
    if (!user) return;
    const list = Array.isArray(latestNotificationData.notifications) ? latestNotificationData.notifications : [];
    let changed = false;

    list.forEach(item => {
      if (!notificationId || item.id === notificationId) {
        if (!item.isRead) changed = true;
        item.isRead = true;
        pendingReadNotificationIds.add(item.id);
      }
    });
    if (notificationId) pendingReadNotificationIds.add(notificationId);

    if (changed) {
      latestNotificationData.unreadCount = list.filter(item => !item.isRead).length;
      updateNotificationBadge(latestNotificationData.unreadCount);
      if (activeTab === 'notifications') {
        const main = document.getElementById('main-view');
        if (main) main.innerHTML = renderNotificationsView(user);
      }
    }

    lastSyncedNotifAt = Date.now();
    if (Store.markNotificationsRead) {
      await Store.markNotificationsRead(user.id, notificationId).catch(() => {});
    }
  }

  window.handleMarkSingleNotificationRead = async function (notificationId) {
    const user = getCurrentUser();
    if (!user) return;
    await markNotificationReadLocallyAndPersist(user, notificationId);
    showToast('Notification marked as read.', 'success');
  };

  window.openNotificationTargetScreen = function (notificationId) {
    const user = getCurrentUser();
    if (!user) return;
    const list = Array.isArray(latestNotificationData.notifications) ? latestNotificationData.notifications : [];
    const n = list.find(item => item.id === notificationId);
    closeModal(true);
    if (!n) return;

    const meta = getNotificationTargetMeta(user, n);
    if (isOfferNotification(n)) {
      activePromoOffer = {
        title: n.title,
        body: n.body,
        promoCode: n?.data?.promoCode || n.referenceId || ''
      };
    }
    if (meta.subFilter) {
      adminRequestFilter = meta.subFilter;
    }

    const navItems = getNavItemsForRole(user.role);
    const targetTab = navItems.some(item => item.id === meta.tab) ? meta.tab : getDefaultTabForRole(user.role);
    navigateTo(targetTab);
  };

  window.copyNotificationPromoCode = async function (code) {
    if (!code) return;
    const ok = await copyTextToClipboard(String(code));
    showToast(ok ? `Promo code ${code} copied.` : 'Could not copy code automatically.', ok ? 'success' : 'error');
  };

  window.handleNotificationClick = async function (notificationId) {
    const user = getCurrentUser();
    if (!user) return;
    const list = Array.isArray(latestNotificationData.notifications) ? latestNotificationData.notifications : [];
    const n = list.find(item => item.id === notificationId);
    if (!n) return;

    const wasUnread = !n.isRead;
    const meta = getNotificationTargetMeta(user, n);
    const isOffer = isOfferNotification(n);
    const isParcel = String(n.eventType || '').toLowerCase().includes('parcel');
    const promoCode = n?.data?.promoCode || (isOffer ? n.referenceId : '');
    const timeLabel = formatNotificationTimestamp(n.createdAt);

    // Show details modal immediately and persist read state
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    if (modalRoot && modalCard) {
      modalRoot.classList.remove('hidden');
      modalRoot.classList.add('flex');
      modalCard.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isOffer
                  ? 'bg-brand-green text-brand-blueDeep'
                  : isParcel
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-blue-100 text-brand-blue'
              }">
                <i class="fa-solid ${isOffer ? 'fa-gift' : isParcel ? 'fa-box-open' : 'fa-car-side'}"></i>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold inline-flex items-center gap-1">
                    <i class="fa-solid fa-check-double text-[9px]"></i>${wasUnread ? 'Marked Read' : 'Read'}
                  </span>
                  ${isOffer ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">Offer</span>' : ''}
                  ${timeLabel ? `<span class="text-[11px] text-slate-400">${escapeHtml(timeLabel)}</span>` : ''}
                </div>
                <h3 class="font-display font-bold text-lg text-brand-blueDeep mt-1">${escapeHtml(n.title)}</h3>
              </div>
            </div>
            <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center shrink-0">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="rounded-2xl p-4 bg-slate-50 border border-blue-100 text-sm text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(n.body)}</div>

          ${promoCode ? `
            <div class="rounded-2xl p-3.5 bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Promo Code</div>
                <div class="font-mono font-black text-base text-emerald-950">${escapeHtml(promoCode)}</div>
              </div>
              <button type="button" onclick="copyNotificationPromoCode('${escapeHtml(promoCode)}')"
                class="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-xs font-bold text-emerald-800 transition">
                <i class="fa-regular fa-copy mr-1"></i>Copy
              </button>
            </div>
          ` : ''}

          <div class="flex items-center gap-2.5 pt-1">
            <button type="button" onclick="closeModal()" class="px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-bold text-brand-blue transition">
              Close
            </button>
            <button type="button" onclick="openNotificationTargetScreen('${escapeHtml(n.id)}')"
              class="flex-1 py-2.5 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5">
              <span>${escapeHtml(meta.ctaLabel)}</span>
              <i class="fa-solid fa-arrow-right text-[11px]"></i>
            </button>
          </div>
        </div>
      `;
    }

    if (wasUnread) {
      await markNotificationReadLocallyAndPersist(user, n.id);
    }
  };

  window.handleMarkAllNotificationsRead = async function () {
    const user = getCurrentUser();
    if (!user) return;
    await markNotificationReadLocallyAndPersist(user, null);
    showToast('All notifications marked as read.', 'success');
  };

  window.handleRequestBrowserNotifications = async function () {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    showToast(perm === 'granted' ? 'Notifications enabled!' : 'Browser notification permission not granted.', perm === 'granted' ? 'success' : 'info');
    if (activeTab === 'notifications') renderApp();
  };

  window.openSendOfferModal = function (preselectedUserId = '') {
    const actor = getCurrentUser();
    if (!actor || (actor.role !== 'admin' && actor.role !== 'superadmin')) return;
    const passengers = (state.users || []).filter(u => u.role === 'passenger');
    const targetUser = preselectedUserId ? (state.users || []).find(u => u.id === preselectedUserId) : null;

    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Targeted Offer Alert</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">Send Offer Notification</h3>
          <p class="text-xs text-slate-600">User receives this offer on their Notifications screen and gets redirected on tap.</p>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit="submitSendOfferNotification(event)" class="space-y-3.5">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Recipient</label>
          <select id="offer-target-user"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
            <option value="">All Passengers (${passengers.length})</option>
            ${(targetUser && targetUser.role !== 'passenger' ? [targetUser, ...passengers] : passengers).map(u => `
              <option value="${escapeHtml(u.id)}" ${preselectedUserId === u.id ? 'selected' : ''}>
                ${escapeHtml(u.name)} (${escapeHtml(u.phone)})
              </option>
            `).join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Offer Title *</label>
          <input id="offer-title" type="text" required placeholder="e.g. ₹100 Off Your Next Shrirampur ⇄ Pune Ride"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Offer Details *</label>
          <textarea id="offer-body" rows="2" required placeholder="e.g. Valid on morning & evening departures this week. Tap to book now!"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900"></textarea>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Promo Code (Optional)</label>
            <input id="offer-promo-code" type="text" placeholder="e.g. DAILY100"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm font-mono uppercase text-slate-900">
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Open Screen on Tap</label>
            <select id="offer-target-tab"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-sm text-slate-900">
              <option value="search">Book Ride Screen</option>
              <option value="parcel">Send Parcel Screen</option>
            </select>
          </div>
        </div>

        <button type="submit" class="w-full py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
          <i class="fa-solid fa-paper-plane mr-1.5 text-brand-greenLight"></i>Send Offer Notification
        </button>
      </form>
    `;
  };

  window.submitSendOfferNotification = async function (e) {
    e.preventDefault();
    const actor = getCurrentUser();
    if (!actor || !Store.sendOfferNotification) return;
    const res = await Store.sendOfferNotification(actor.id, {
      targetUserId: document.getElementById('offer-target-user')?.value || '',
      title: document.getElementById('offer-title')?.value || '',
      body: document.getElementById('offer-body')?.value || '',
      promoCode: (document.getElementById('offer-promo-code')?.value || '').toUpperCase(),
      targetTab: document.getElementById('offer-target-tab')?.value || 'search'
    });
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Could not send offer notification.', 'error');
      return;
    }
    closeModal(true);
    showToast(`Offer sent to ${res.count || 1} user(s)!`, 'success');
    await syncNotifications(true);
  };

  window.DailyCabNativeBridge = {
    setDeviceAccount: payload => applyAndroidDeviceAccount(payload, true),
    setDeviceEmail: (email, name) => applyAndroidDeviceAccount({ email, name }, true),
    detectDeviceAccount: detectAndroidDeviceAccount,
    registerPushToken: async (token, platform = 'android', provider = 'fcm', deviceLabel = 'DailyCab Mobile App') => {
      pendingNativePushPayload = { token, platform, provider, deviceLabel };
      const user = getCurrentUser();
      if (user) {
        await detectAndRegisterMobilePushToken(user);
        return true;
      }
      return false;
    },
    unregisterPushToken: async (token) => {
      const user = getCurrentUser();
      if (user && Store.unregisterPushToken) {
        return Store.unregisterPushToken(user.id, token);
      }
      return { ok: true };
    },
    refreshNotifications: () => syncNotifications(true)
  };

  function isSuperAdminUser() {
    const user = getCurrentUser();
    return Boolean(user && user.role === 'superadmin');
  }

  function requireSuperAdminDbAccess() {
    if (isSuperAdminUser()) return true;
    showToast('Only Super Admin can manage database connections.', 'error');
    return false;
  }

  function createSuperAdminCloudButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-cloud-status-btn', '');
    btn.setAttribute('onclick', 'openFirebaseSetupModal()');
    btn.title = 'Database Connection Status';
    btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white transition';
    btn.innerHTML = '<span data-cloud-dot class="w-2 h-2 rounded-full bg-amber-300"></span><span data-cloud-label class="hidden md:inline">Local DB</span>';
    return btn;
  }

  function updateCloudStatusBadge(status) {
    const s = status || (Store.getCloudStatus ? Store.getCloudStatus() : { mode: 'local', connected: false });
    const isSuperAdmin = isSuperAdminUser();
    const slot = document.getElementById('superadmin-db-slot');

    if (!isSuperAdmin) {
      if (slot) slot.innerHTML = '';
      document.querySelectorAll('[data-cloud-status-btn]').forEach(btn => {
        btn.style.display = 'none';
        if (typeof btn.remove === 'function') btn.remove();
      });
      return;
    }

    if (!document.querySelector('[data-cloud-status-btn]')) {
      const btn = createSuperAdminCloudButton();
      if (slot) {
        slot.appendChild(btn);
      } else {
        const previewBtn = document.getElementById('btn-mobile-preview');
        if (previewBtn && previewBtn.parentNode) {
          previewBtn.parentNode.insertBefore(btn, previewBtn);
        }
      }
    }

    document.querySelectorAll('[data-cloud-status-btn]').forEach(btn => {
      btn.classList.remove('hidden');
      btn.classList.add('inline-flex');
      if (btn.style) btn.style.display = '';
    });
    document.querySelectorAll('[data-cloud-dot]').forEach(dot => {
      if (s.connected) {
        dot.className = 'w-2 h-2 rounded-full bg-brand-green';
      } else if (s.connecting) {
        dot.className = 'w-2 h-2 rounded-full bg-sky-300 animate-pulse';
      } else if (s.error) {
        dot.className = 'w-2 h-2 rounded-full bg-rose-400';
      } else {
        dot.className = 'w-2 h-2 rounded-full bg-amber-300';
      }
    });
    document.querySelectorAll('[data-cloud-label]').forEach(lbl => {
      if (s.connected && s.mode === 'supabase') {
        lbl.textContent = 'Supabase Live';
      } else if (s.connected) {
        lbl.textContent = 'Firebase Live';
      } else if (s.connecting) {
        lbl.textContent = 'Connecting DB...';
      } else if (s.error) {
        lbl.textContent = 'DB Error';
      } else {
        lbl.textContent = 'Local DB';
      }
    });
  }

  function extractFirebaseConfig(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.apiKey && parsed.projectId) return parsed;
    } catch (e) {
      // Fallback: parse Firebase Console JS object literal syntax
    }
    const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    const result = {};
    keys.forEach(k => {
      const re = new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`);
      const m = text.match(re);
      if (m && m[1]) result[k] = m[1].trim();
    });
    return (result.apiKey && result.projectId) ? result : null;
  }

  window.switchDbSetupTab = function (provider) {
    const sbPanel = document.getElementById('db-panel-supabase');
    const fbPanel = document.getElementById('db-panel-firebase');
    const sbBtn = document.getElementById('db-tab-supabase');
    const fbBtn = document.getElementById('db-tab-firebase');
    if (provider === 'supabase') {
      sbPanel?.classList.remove('hidden');
      fbPanel?.classList.add('hidden');
      if (sbBtn) sbBtn.className = 'py-2 rounded-xl text-xs font-bold bg-brand-blue text-white shadow';
      if (fbBtn) fbBtn.className = 'py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-brand-blue';
    } else {
      sbPanel?.classList.add('hidden');
      fbPanel?.classList.remove('hidden');
      if (fbBtn) fbBtn.className = 'py-2 rounded-xl text-xs font-bold bg-brand-blue text-white shadow';
      if (sbBtn) sbBtn.className = 'py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-brand-blue';
    }
  };

  window.openFirebaseSetupModal = function () {
    if (!requireSuperAdminDbAccess()) return;
    const status = Store.getCloudStatus ? Store.getCloudStatus() : { mode: 'local', connected: false };
    const isFb = status.mode === 'firestore';
    const modalRoot = document.getElementById('modal-root');
    const modalCard = document.getElementById('modal-card');
    modalRoot.classList.remove('hidden');
    modalRoot.classList.add('flex');

    modalCard.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Permanent Cloud Database</span>
          <h3 class="font-display font-bold text-xl text-brand-blueDeep">Connect Live Database</h3>
        </div>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-full bg-blue-50 text-brand-blueDeep flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="p-3.5 rounded-2xl border mb-4 text-xs ${
        status.connected
          ? 'bg-emerald-50 border-emerald-300 text-lime-900'
          : status.error
          ? 'bg-rose-50 border-rose-300 text-rose-800'
          : 'bg-blue-50 border-blue-200 text-brand-blueDeep'
      }">
        ${
          status.connected
            ? `<strong>Connected Live (${status.mode === 'supabase' ? 'Supabase PostgreSQL' : 'Firebase Firestore'})</strong>: <code>${escapeHtml(status.projectId)}</code>. All data persists permanently across devices.`
            : status.error
            ? `<strong>Connection Issue (${escapeHtml(status.projectId || 'Cloud DB')}):</strong> ${escapeHtml(status.error)}`
            : `Currently running on <strong>Local Browser Storage</strong>. Connect <strong>Supabase PostgreSQL</strong> below (or commit credentials in <code>supabase-config.js</code> for all users).`
        }
      </div>

      <div class="grid grid-cols-2 p-1 rounded-2xl bg-blue-50 border border-blue-100 mb-4">
        <button id="db-tab-supabase" type="button" onclick="switchDbSetupTab('supabase')"
          class="py-2 rounded-xl text-xs font-bold ${!isFb ? 'bg-brand-blue text-white shadow' : 'text-slate-600 hover:text-brand-blue'}">
          Supabase (PostgreSQL)
        </button>
        <button id="db-tab-firebase" type="button" onclick="switchDbSetupTab('firebase')"
          class="py-2 rounded-xl text-xs font-bold ${isFb ? 'bg-brand-blue text-white shadow' : 'text-slate-600 hover:text-brand-blue'}">
          Firebase (Firestore)
        </button>
      </div>

      <form id="db-panel-supabase" onsubmit="handleConnectSupabase(event)" class="space-y-3 ${isFb ? 'hidden' : ''}">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Supabase Project URL</label>
          <input id="sb-url-input" type="url" required placeholder="https://your-project.supabase.co"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900">
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Supabase <code>anon</code> Public Key</label>
          <textarea id="sb-anon-input" rows="3" required placeholder="eyJhbGciOi..."
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900"></textarea>
        </div>
        <label class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input id="sb-edge-otp" type="checkbox" class="accent-blue-600 w-4 h-4">
          Use deployed <code>send-otp</code> Edge Function for live SMS OTP
        </label>
        <div class="flex items-center gap-2">
          <button type="submit" class="flex-1 py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            Connect Supabase DB
          </button>
          ${status.hasOverride ? `
            <button type="button" onclick="handleDisconnectFirebaseOverride()" class="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs">
              Disconnect
            </button>
          ` : ''}
        </div>
      </form>

      <form id="db-panel-firebase" onsubmit="handleConnectFirebase(event)" class="space-y-3 ${!isFb ? 'hidden' : ''}">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Paste <code>firebaseConfig</code> (JSON or JS snippet from Firebase Console)</label>
          <textarea id="fb-config-input" rows="6" placeholder='{
  apiKey: "AIza...",
  authDomain: "your-app.firebaseapp.com",
  projectId: "your-app",
  storageBucket: "your-app.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc"
}' class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-blue-200 text-xs font-mono text-slate-900"></textarea>
        </div>
        <div class="flex items-center gap-2">
          <button type="submit" class="flex-1 py-3 rounded-xl btn-bio-electric font-bold text-xs uppercase tracking-wider">
            Connect Cloud Firestore
          </button>
          ${status.hasOverride ? `
            <button type="button" onclick="handleDisconnectFirebaseOverride()" class="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs">
              Disconnect
            </button>
          ` : ''}
        </div>
      </form>
      <div class="mt-4 pt-3 border-t border-blue-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
        <span>Need to clear old rides/bookings?</span>
        <button type="button" onclick="handleResetDemo()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700 font-bold">
          Clear &amp; Start Fresh
        </button>
      </div>
    `;
  };

  window.handleConnectSupabase = async function (e) {
    e.preventDefault();
    if (!requireSuperAdminDbAccess()) return;
    const url = (document.getElementById('sb-url-input')?.value || '').trim();
    const anonKey = (document.getElementById('sb-anon-input')?.value || '').trim();
    const useEdgeFunctionOtp = Boolean(document.getElementById('sb-edge-otp')?.checked);
    if (!url || !anonKey) {
      showToast('Please enter both Supabase Project URL and anon public key.', 'error');
      return;
    }
    closeModal();
    showToast('Connecting to Supabase PostgreSQL...', 'info');
    try {
      await Store.setSupabaseConfigOverride({ url, anonKey, useEdgeFunctionOtp });
      const st = Store.getCloudStatus();
      if (st.connected) {
        showToast(`Connected live to Supabase (${st.projectId})!`, 'success');
      } else if (st.error) {
        showToast(`Supabase error: ${st.error}`, 'error');
      }
    } catch (err) {
      showToast(err && err.message ? err.message : 'Failed to connect Supabase.', 'error');
    }
  };

  window.handleConnectFirebase = async function (e) {
    e.preventDefault();
    if (!requireSuperAdminDbAccess()) return;
    const raw = document.getElementById('fb-config-input')?.value || '';
    const parsed = extractFirebaseConfig(raw);
    if (!parsed) {
      showToast('Could not find apiKey and projectId in pasted Firebase config.', 'error');
      return;
    }
    closeModal();
    showToast(`Connecting to Firebase (${parsed.projectId})...`, 'info');
    try {
      await Store.setFirebaseConfigOverride(parsed);
      const st = Store.getCloudStatus();
      if (st.connected) {
        showToast(`Connected live to Cloud Firestore (${st.projectId})!`, 'success');
      } else if (st.error) {
        showToast(`Firebase error: ${st.error}`, 'error');
      }
    } catch (err) {
      showToast(err && err.message ? err.message : 'Failed to connect Firebase.', 'error');
    }
  };

  window.handleDisconnectFirebaseOverride = async function () {
    if (!requireSuperAdminDbAccess()) return;
    closeModal();
    await Store.clearFirebaseConfigOverride();
    state = Store.loadState();
    updateCloudStatusBadge(Store.getCloudStatus());
    showToast('Switched back to default database config.', 'info');
    renderApp();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const yearEl = document.getElementById('auth-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    const modalRoot = document.getElementById('modal-root');
    if (modalRoot) {
      modalRoot.addEventListener('click', (ev) => {
        if (ev.target === modalRoot) closeModal();
      });
    }

    hydrateCitySelect(document.getElementById('reg-city'), '');
    hydratePinOtpFields(document);
    detectAndroidDeviceAccount();
    renderApp();
    updateCloudStatusBadge(Store.getCloudStatus ? Store.getCloudStatus() : null);

    const splashEl = document.getElementById('app-splash');
    const splashVid = document.getElementById('splash-video');
    const urlParams = new URLSearchParams(window.location.search || '');
    const rawParamCode = parseInt(urlParams.get('version_code') || '', 10);
    const effectiveClientVersionCode = Number.isFinite(rawParamCode) && rawParamCode > 0 ? rawParamCode : (Store.APP_META.versionCode || 30);
    const rawPlatform = String(urlParams.get('platform') || '').trim().toLowerCase();
    const isIosUa = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const hasNativeBridge = Boolean(
      window.AndroidBridge ||
      window.DailyCabNativeBridge ||
      window.ReactNativeWebView ||
      (window.webkit && window.webkit.messageHandlers && (window.webkit.messageHandlers.DailyCabNative || window.webkit.messageHandlers.nativeBridge))
    );
    const detectedPlatform = (rawPlatform === 'android' || rawPlatform === 'ios')
      ? rawPlatform
      : (hasNativeBridge ? (isIosUa ? 'ios' : 'android') : 'web');
    let pendingAppConfig = null;
    let splashFinished = !splashEl;

    const applySplashAppConfig = () => {
      if (!splashFinished || !pendingAppConfig) return;
      if (detectedPlatform !== 'android' && detectedPlatform !== 'ios') return;
      if (pendingAppConfig.forceUpdate || pendingAppConfig.softUpdate) {
        window.renderAppUpdateModal(pendingAppConfig);
      }
    };

    if (Store.fetchAppConfig && (detectedPlatform === 'android' || detectedPlatform === 'ios')) {
      Store.fetchAppConfig(effectiveClientVersionCode, detectedPlatform)
        .then((cfg) => {
          pendingAppConfig = cfg;
          applySplashAppConfig();
        })
        .catch(() => {});
    }

    if (splashEl) {
      let closedSplash = false;
      const dismissSplash = () => {
        if (closedSplash) return;
        closedSplash = true;
        splashEl.classList.add('opacity-0');
        setTimeout(() => {
          splashEl.classList.add('hidden');
          splashFinished = true;
          applySplashAppConfig();
          if (!getCurrentUser() && !isForceUpdateBlocked) {
            document.getElementById('auth-phone')?.focus();
          }
        }, 320);
      };

      if (splashVid) {
        try {
          splashVid.playbackRate = 2.2;
          const p = splashVid.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) {}
        splashVid.addEventListener('ended', dismissSplash, { once: true });
      }
      setTimeout(dismissSplash, 2800);
    }

    if (Store.initCloudSync) {
      Store.initCloudSync((cloudState, status) => {
        state = cloudState;
        updateCloudStatusBadge(status);

        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        const modalOpen = modalRoot && !modalRoot.classList.contains('hidden');
        const editingInsideApp = getCurrentUser() && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag);
        if (!modalOpen && !editingInsideApp) {
          renderApp();
        } else if (getCurrentUser()) {
          syncNotifications(false);
        }
      });
    }
  });
})(window, document);
