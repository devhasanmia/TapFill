const API_BASE = '';

document.addEventListener('DOMContentLoaded', () => {
  // Check Shopkeeper login session first
  checkShopkeeperSession();

  // Restore sync values from localStorage if available
  const savedMob = localStorage.getItem('tapfill_user_mobileNo');
  if (savedMob) document.getElementById('mobileNo').value = savedMob;

  // Bind Sync button
  const btnLoad = document.getElementById('btnLoadProfile');
  if (btnLoad) {
    btnLoad.addEventListener('click', handleSyncProfile);
  }

  // Set up Event Listeners for the form conditional toggles
  setupFormToggles();
  setupFormSubmission();
  setupJSONAutofill();
  setupShopkeeperAuth();
});

// ==================== PROFILE SYNC WORKFLOW ====================

async function handleSyncProfile() {
  const mobInput = document.getElementById('mobileNo');
  const configStatus = document.getElementById('configStatus');
  const formContent = document.getElementById('itl-dashboard-content');
  
  if (!mobInput || !configStatus || !formContent) return;
  
  const mob = mobInput.value.trim();
  
  if (!mob) {
    showStatusMsg(configStatus, 'Please fill the Mobile Number.', 'error');
    return;
  }
  
  showStatusMsg(configStatus, 'Synchronizing profile...', 'loading');
  formContent.classList.add('hidden');
  
  const shopkeeperMobile = localStorage.getItem('tapfill_shopkeeper_mobile') || '';
  try {
    const res = await fetch(`${API_BASE}/api/fetch?mobileNo=${encodeURIComponent(mob)}&shopkeeperMobile=${encodeURIComponent(shopkeeperMobile)}`);
    const json = await res.json();
    
    // Save credentials to localStorage for next time
    localStorage.setItem('tapfill_user_mobileNo', mob);
    
    if (json.status === 'success') {
      showStatusMsg(configStatus, 'Sync complete! Update your details below.', 'success');
      populateForm(json.data);
      formContent.classList.remove('hidden');
    } else {
      // 404 - Not found, create new
      showStatusMsg(configStatus, 'Profile not found. Registering a NEW profile.', 'success');
      resetForm();
      
      // Set the synced mobile number and lock it
      const mobileField = document.querySelector('[name="f[mobile]"]');
      if (mobileField) {
        mobileField.value = mob;
        mobileField.setAttribute('readonly', 'true');
      }
      formContent.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Profile sync error:', error);
    showStatusMsg(configStatus, 'Failed to connect to local server.', 'error');
  }
}

function populateForm(data) {
  if (!data) return;
  const form = document.getElementById('itl_job_form');
  
  // Reset form first
  resetForm();

  // Populate fields
  Object.keys(data).forEach(key => {
    const input = form.querySelector(`[name="f[${key}]"]`);
    if (input) {
      input.value = data[key] || '';
    }
  });

  // Handle toggles
  const maritalSelect = document.getElementById('field_marital_status');
  if (maritalSelect) {
    maritalSelect.value = data.marital_status || '';
    maritalSelect.dispatchEvent(new Event('change'));
  }

  ['nid', 'breg', 'passport'].forEach(type => {
    const select = document.getElementById(`field_${type}`);
    if (select) {
      select.value = data[type] || 'No';
      select.dispatchEvent(new Event('change'));
    }
  });

  const sameAddressCheck = document.getElementById('field_is_permanent_same');
  if (sameAddressCheck) {
    sameAddressCheck.checked = !!data.is_permanent_same;
    sameAddressCheck.dispatchEvent(new Event('change'));
  }

  const hasGradCheck = document.getElementById('field_has_graduation');
  if (hasGradCheck) {
    hasGradCheck.checked = !!data.gra_exam;
    hasGradCheck.dispatchEvent(new Event('change'));
  }

  const hasMasCheck = document.getElementById('field_has_masters');
  if (hasMasCheck) {
    hasMasCheck.checked = !!data.mas_exam;
    hasMasCheck.dispatchEvent(new Event('change'));
  }

  // Mobile is readonly since it is the unique sync ID
  const mobileField = document.querySelector('[name="f[mobile]"]');
  if (mobileField) {
    mobileField.setAttribute('readonly', 'true');
  }
}

// ==================== FORM TOGGLES ====================

function setupFormToggles() {
  const maritalSelect = document.getElementById('field_marital_status');
  const spouseGroup = document.getElementById('group_spouse_name');
  if (maritalSelect && spouseGroup) {
    maritalSelect.addEventListener('change', () => {
      if (maritalSelect.value === 'Married') {
        spouseGroup.classList.remove('hidden');
        spouseGroup.querySelector('input').setAttribute('required', 'true');
      } else {
        spouseGroup.classList.add('hidden');
        spouseGroup.querySelector('input').removeAttribute('required');
        spouseGroup.querySelector('input').value = '';
      }
    });
  }

  const ids = ['nid', 'breg', 'passport'];
  ids.forEach(type => {
    const selectEl = document.getElementById(`field_${type}`);
    const groupEl = document.getElementById(`group_${type}_no`);
    if (selectEl && groupEl) {
      selectEl.addEventListener('change', () => {
        if (selectEl.value === 'Yes') {
          groupEl.classList.remove('hidden');
          groupEl.querySelector('input').setAttribute('required', 'true');
        } else {
          groupEl.classList.add('hidden');
          groupEl.querySelector('input').removeAttribute('required');
          groupEl.querySelector('input').value = '';
        }
      });
    }
  });

  const permCheckbox = document.getElementById('field_is_permanent_same');
  const permFieldsWrapper = document.getElementById('permanent_fields_wrapper');
  if (permCheckbox && permFieldsWrapper) {
    permCheckbox.addEventListener('change', () => {
      const inputs = permFieldsWrapper.querySelectorAll('input, select');
      if (permCheckbox.checked) {
        permFieldsWrapper.classList.add('opacity-40', 'pointer-events-none');
        inputs.forEach(el => el.removeAttribute('required'));
        syncPermanentAddress();
      } else {
        permFieldsWrapper.classList.remove('opacity-40', 'pointer-events-none');
        inputs.forEach(el => el.setAttribute('required', 'true'));
      }
    });
  }

  const presentFields = ['careof', 'village', 'district', 'upazila', 'post', 'postcode'];
  presentFields.forEach(f => {
    const presentEl = document.querySelector(`[name="f[present_${f}]"]`);
    if (presentEl) {
      presentEl.addEventListener('input', () => {
        if (document.getElementById('field_is_permanent_same').checked) {
          syncPermanentAddress();
        }
      });
      if (presentEl.tagName === 'SELECT') {
        presentEl.addEventListener('change', () => {
          if (document.getElementById('field_is_permanent_same').checked) {
            syncPermanentAddress();
          }
        });
      }
    }
  });

  const hasGradCheck = document.getElementById('field_has_graduation');
  const graduationWrapper = document.getElementById('graduation_fields_wrapper');
  if (hasGradCheck && graduationWrapper) {
    hasGradCheck.addEventListener('change', () => {
      const inputs = graduationWrapper.querySelectorAll('input, select');
      if (hasGradCheck.checked) {
        graduationWrapper.classList.remove('opacity-40', 'pointer-events-none');
        inputs.forEach(el => el.setAttribute('required', 'true'));
      } else {
        graduationWrapper.classList.add('opacity-40', 'pointer-events-none');
        inputs.forEach(el => {
          el.removeAttribute('required');
          el.value = '';
        });
      }
    });
  }

  const hasMasCheck = document.getElementById('field_has_masters');
  const mastersWrapper = document.getElementById('masters_fields_wrapper');
  if (hasMasCheck && mastersWrapper) {
    hasMasCheck.addEventListener('change', () => {
      const inputs = mastersWrapper.querySelectorAll('input, select');
      if (hasMasCheck.checked) {
        mastersWrapper.classList.remove('opacity-40', 'pointer-events-none');
        inputs.forEach(el => el.setAttribute('required', 'true'));
      } else {
        mastersWrapper.classList.add('opacity-40', 'pointer-events-none');
        inputs.forEach(el => {
          el.removeAttribute('required');
          el.value = '';
        });
      }
    });
  }
}

function syncPermanentAddress() {
  const fields = ['careof', 'village', 'district', 'upazila', 'post', 'postcode'];
  fields.forEach(f => {
    const presentVal = document.querySelector(`[name="f[present_${f}]"]`).value;
    document.querySelector(`[name="f[permanent_${f}]"]`).value = presentVal;
  });
}

// ==================== FORM SUBMISSION ====================

function setupFormSubmission() {
  const form = document.getElementById('itl_job_form');
  const formMsg = document.getElementById('form_msg');
  if (!form) return;
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formMsg.classList.add('hidden');
    formMsg.innerText = '';
    
    const saveBtn = document.getElementById('btn_save');
    saveBtn.disabled = true;
    saveBtn.innerText = 'Saving profile details...';
    
    const shopkeeperMobile = localStorage.getItem('tapfill_shopkeeper_mobile') || '';
    const payload = {
      shopkeeperMobile: shopkeeperMobile
    };
    
    const formData = new FormData(form);
    for (let [key, val] of formData.entries()) {
      if (key.startsWith('f[')) {
        const cleanKey = key.slice(2, -1);
        payload[cleanKey] = val.trim();
      }
    }
    
    payload.mobileNo = payload.mobile;
    
    const hasGradCheck = document.getElementById('field_has_graduation');
    const hasMasCheck = document.getElementById('field_has_masters');
    const sameAddressCheck = document.getElementById('field_is_permanent_same');
    
    payload.has_graduation = hasGradCheck ? hasGradCheck.checked : false;
    payload.has_masters = hasMasCheck ? hasMasCheck.checked : false;
    payload.is_permanent_same = sameAddressCheck ? sameAddressCheck.checked : false;
    
    if (!payload.has_graduation) {
      ['gra_exam', 'gra_subject', 'gra_institute', 'gra_year', 'gra_duration', 'gra_result_type', 'gra_result'].forEach(k => delete payload[k]);
    }
    if (!payload.has_masters) {
      ['mas_exam', 'mas_subject', 'mas_institute', 'mas_year', 'mas_duration', 'mas_result_type', 'mas_result'].forEach(k => delete payload[k]);
    }

    try {
      const res = await fetch(`${API_BASE}/api/profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      
      if (json.status === 'success') {
        showStatusMsg(formMsg, 'Your profile details have been saved successfully!', 'success');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        showStatusMsg(formMsg, `Error: ${json.message}`, 'error');
      }
    } catch (error) {
      console.error('Save error:', error);
      showStatusMsg(formMsg, 'Failed to connect to the backend server.', 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerText = 'Save Applicant Data';
    }
  });
}

function resetForm() {
  const form = document.getElementById('itl_job_form');
  const formMsg = document.getElementById('form_msg');
  if (form) form.reset();
  if (formMsg) formMsg.classList.add('hidden');
  
  const sameAddressCheck = document.getElementById('field_is_permanent_same');
  if (sameAddressCheck) {
    sameAddressCheck.checked = false;
    sameAddressCheck.dispatchEvent(new Event('change'));
  }
  
  const hasGradCheck = document.getElementById('field_has_graduation');
  if (hasGradCheck) {
    hasGradCheck.checked = true;
    hasGradCheck.dispatchEvent(new Event('change'));
  }
  
  const hasMasCheck = document.getElementById('field_has_masters');
  if (hasMasCheck) {
    hasMasCheck.checked = false;
    hasMasCheck.dispatchEvent(new Event('change'));
  }
  
  const maritalSelect = document.getElementById('field_marital_status');
  if (maritalSelect) maritalSelect.dispatchEvent(new Event('change'));
  
  const ids = ['nid', 'breg', 'passport'];
  ids.forEach(type => {
    const el = document.getElementById(`field_${type}`);
    if (el) el.dispatchEvent(new Event('change'));
  });
  
  document.getElementById('json_paste_area').value = '';
  document.getElementById('json_msg').innerText = '';
}

// ==================== JSON AUTOFILL ====================

function setupJSONAutofill() {
  const btnPrompt = document.getElementById('btn_copy_prompt');
  const btnAutofill = document.getElementById('btn_autofill');
  const pasteArea = document.getElementById('json_paste_area');
  const msgEl = document.getElementById('json_msg');

  if (btnPrompt) {
    btnPrompt.addEventListener('click', () => {
      const promptText = `Please structure the candidate details as a raw JSON matching the following schema fields:
{
  "name": "Full Name",
  "name_bn": "Name in Bengali",
  "mobile": "11 Digit Phone Number",
  "father": "Father's Name",
  "father_bn": "Father Name in Bengali",
  "mother": "Mother's Name",
  "mother_bn": "Mother Name in Bengali",
  "dob": "YYYY-MM-DD",
  "religion": "Islam/Hinduism/Christianity/Buddhism",
  "gender": "Male/Female",
  "marital_status": "Single/Married",
  "spouse_name": "Spouse Name (If Married)",
  "quota": "Not Applicable/Freedom Fighter/Orphan/Tribal/Ansar-VDP/Physically Handicapped",
  "dep_status": "Not Applicable/Govt. Employee/Semi Govt. Employee/Autonomous/Departmental Candidate",
  "nid": "Yes/No",
  "nid_no": "National ID Number",
  "breg": "Yes/No",
  "breg_no": "Birth Registration Number",
  "passport": "Yes/No",
  "passport_no": "Passport Number",
  "email": "Email Address",
  "present_careof": "Care of name",
  "present_village": "Village address",
  "present_district": "District name (must match BD district list like Dhaka, Bogura, etc)",
  "present_upazila": "Upazila/Thana name",
  "present_post": "Post Office name",
  "present_postcode": "Post code",
  "is_permanent_same": true/false,
  "permanent_careof": "Permanent Care Of (If not same)",
  "permanent_village": "Permanent Village (If not same)",
  "permanent_district": "Permanent District (If not same)",
  "permanent_upazila": "Permanent Upazila (If not same)",
  "permanent_post": "Permanent Post Office (If not same)",
  "permanent_postcode": "Permanent Post code (If not same)",
  "ssc_exam": "S.S.C/Dakhil/S.S.C Vocational/O Level",
  "ssc_board": "Dhaka/Cumilla/Rajshahi/Jessore/Chittagong/Barisal/Sylhet/Dinajpur/Mymensingh/Madrasah/BTEB",
  "ssc_roll": "SSC Roll Number",
  "ssc_group": "Science/Humanities/Business Studies/General/Others",
  "ssc_year": "SSC Passing Year",
  "ssc_result_type": "GPA (Out of 5)/GPA (Out of 4)/First Division/Second Division",
  "ssc_result": "GPA Result (e.g. 5.00)",
  "hsc_exam": "H.S.C/Alim/H.S.C Vocational/A Level",
  "hsc_board": "Dhaka/Cumilla/Rajshahi/Jessore/Chittagong/Barisal/Sylhet/Dinajpur/Mymensingh/Madrasah/BTEB",
  "hsc_roll": "HSC Roll Number",
  "hsc_group": "Science/Humanities/Business Studies/General/Others",
  "hsc_year": "HSC Passing Year",
  "hsc_result_type": "GPA (Out of 5)/GPA (Out of 4)/First Division/Second Division",
  "hsc_result": "GPA Result (e.g. 4.80)",
  "gra_exam": "B.Sc (Honours)/B.A (Honours)/B.S.S (Honours)/B.B.A/LL.B (Honours)/Honours/Pass Course/BBS/Diploma",
  "gra_subject": "Graduation Subject name",
  "gra_institute": "University name",
  "gra_year": "Graduation Passing Year",
  "gra_duration": "4 Years/3 Years/5 Years/2 Years",
  "gra_result_type": "GPA (Out of 4)/GPA (Out of 5)/First Division",
  "gra_result": "Graduation CGPA (e.g. 3.75)",
  "mas_exam": "M.Sc/M.A/M.S.S/M.B.A/LL.M/Masters/Others",
  "mas_subject": "Masters Subject",
  "mas_institute": "Masters University",
  "mas_year": "Masters Passing Year",
  "mas_duration": "1 Year/2 Years",
  "mas_result_type": "GPA (Out of 4)/GPA (Out of 5)/First Division",
  "mas_result": "Masters CGPA (e.g. 3.80)"
}`;
      navigator.clipboard.writeText(promptText).then(() => {
        alert('Gemini Prompt copied to clipboard! You can paste this to Gemini to structure raw text into this JSON format.');
      });
    });
  }

  if (btnAutofill) {
    btnAutofill.addEventListener('click', () => {
      msgEl.innerText = '';
      const rawVal = pasteArea.value.trim();
      if (!rawVal) {
        showStatusMsg(msgEl, 'Please paste JSON data first.', 'error');
        return;
      }

      try {
        const data = JSON.parse(rawVal);
        const form = document.getElementById('itl_job_form');
        
        const cleanData = {};
        Object.keys(data).forEach(key => {
          const cleanKey = key.replace(/^f\[/, '').replace(/\]$/, '');
          cleanData[cleanKey] = data[key];
        });

        // Loop inputs and map (excluding mobile to prevent overriding the synced ID)
        Object.keys(cleanData).forEach(key => {
          if (key === 'mobile') return;
          const input = form.querySelector(`[name="f[${key}]"]`);
          if (input) {
            input.value = cleanData[key] !== undefined && cleanData[key] !== null ? String(cleanData[key]).trim() : '';
          }
        });

        const spouseInput = form.querySelector('[name="f[spouse_name]"]');
        const maritalSelect = document.getElementById('field_marital_status');
        if (maritalSelect) {
          if (cleanData.spouse_name || cleanData.marital_status === 'Married') {
            maritalSelect.value = 'Married';
          } else if (cleanData.marital_status) {
            maritalSelect.value = cleanData.marital_status;
          }
          maritalSelect.dispatchEvent(new Event('change'));
        }

        ['nid', 'breg', 'passport'].forEach(type => {
          const select = document.getElementById(`field_${type}`);
          if (select) {
            if (cleanData[`${type}_no`] || cleanData[type] === 'Yes') {
              select.value = 'Yes';
            } else if (cleanData[type] === 'No') {
              select.value = 'No';
            }
            select.dispatchEvent(new Event('change'));
          }
        });

        const sameAddressCheck = document.getElementById('field_is_permanent_same');
        if (sameAddressCheck) {
          sameAddressCheck.checked = cleanData.is_permanent_same === true || cleanData.is_permanent_same === '1' || cleanData.is_permanent_same === 'true';
          sameAddressCheck.dispatchEvent(new Event('change'));
        }

        const hasGradCheck = document.getElementById('field_has_graduation');
        if (hasGradCheck) {
          hasGradCheck.checked = !!cleanData.gra_exam || cleanData.has_graduation === true;
          hasGradCheck.dispatchEvent(new Event('change'));
        }

        const hasMasCheck = document.getElementById('field_has_masters');
        if (hasMasCheck) {
          hasMasCheck.checked = !!cleanData.mas_exam || cleanData.has_masters === true;
          hasMasCheck.dispatchEvent(new Event('change'));
        }

        showStatusMsg(msgEl, 'Form fields auto-populated successfully! Please review details before saving.', 'success');
      } catch (err) {
        console.error(err);
        showStatusMsg(msgEl, 'Invalid JSON format. Please verify the JSON string.', 'error');
      }
    });
  }
}

// ==================== HELPER FUNCTIONS ====================

function showStatusMsg(el, message, type) {
  if (!el) return;
  el.className = 'text-xs font-bold mt-1.5 block';
  el.innerText = message;
  
  if (type === 'error') el.classList.add('text-red-600');
  else if (type === 'success') el.classList.add('text-emerald-600');
  else if (type === 'loading') el.classList.add('text-amber-600');
}

// ==================== SHOPKEEPER AUTHENTICATION ====================

function checkShopkeeperSession() {
  const shopMob = localStorage.getItem('tapfill_shopkeeper_mobile');
  const shopName = localStorage.getItem('tapfill_shopkeeper_name');
  
  const authPanel = document.getElementById('shopkeeper-auth-panel');
  const workspace = document.getElementById('main-workspace');
  const infoEl = document.getElementById('shopkeeper-info');
  const nameEl = document.getElementById('active-shop-name');
  const mobileEl = document.getElementById('active-shop-mobile');
  const logoutBtn = document.getElementById('btn-shopkeeper-logout');
  
  if (shopMob && shopName) {
    if (authPanel) authPanel.classList.add('hidden');
    if (workspace) workspace.classList.remove('hidden');
    if (infoEl) infoEl.classList.remove('hidden');
    if (nameEl) nameEl.innerText = shopName;
    if (mobileEl) mobileEl.innerText = shopMob;
    if (logoutBtn) logoutBtn.classList.remove('hidden');
  } else {
    if (authPanel) authPanel.classList.remove('hidden');
    if (workspace) workspace.classList.add('hidden');
    if (infoEl) infoEl.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
  }
}

function setupShopkeeperAuth() {
  const loginForm = document.getElementById('shopkeeper-login-form');
  const registerForm = document.getElementById('shopkeeper-register-form');
  const logoutBtn = document.getElementById('btn-shopkeeper-logout');
  
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mobileInput = document.getElementById('login-mobile');
      const passwordInput = document.getElementById('login-password');
      const errMsg = document.getElementById('login-error-msg');
      
      if (!mobileInput || !passwordInput || !errMsg) return;
      
      const mobileNo = mobileInput.value.trim();
      const password = passwordInput.value;
      
      errMsg.classList.add('hidden');
      
      try {
        const res = await fetch('/api/shopkeeper/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobileNo, password })
        });
        const json = await res.json();
        
        if (res.ok && json.status === 'success') {
          localStorage.setItem('tapfill_shopkeeper_mobile', json.data.mobileNo);
          localStorage.setItem('tapfill_shopkeeper_name', json.data.shopName);
          checkShopkeeperSession();
          
          mobileInput.value = '';
          passwordInput.value = '';
        } else {
          errMsg.innerText = json.message || 'Login failed. Try again.';
          errMsg.classList.remove('hidden');
        }
      } catch (err) {
        console.error('Login error:', err);
        errMsg.innerText = 'Failed to connect to authentication server.';
        errMsg.classList.remove('hidden');
      }
    });
  }
  
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const shopInput = document.getElementById('reg-shop-name');
      const mobileInput = document.getElementById('reg-mobile');
      const passwordInput = document.getElementById('reg-password');
      const statusMsg = document.getElementById('reg-status-msg');
      
      if (!shopInput || !mobileInput || !passwordInput || !statusMsg) return;
      
      const shopName = shopInput.value.trim();
      const mobileNo = mobileInput.value.trim();
      const password = passwordInput.value;
      
      showStatusMsg(statusMsg, 'Submitting registration...', 'loading');
      
      try {
        const res = await fetch('/api/shopkeeper/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shopName, mobileNo, password })
        });
        const json = await res.json();
        
        if (res.ok && json.status === 'success') {
          showStatusMsg(statusMsg, json.message, 'success');
          
          shopInput.value = '';
          mobileInput.value = '';
          passwordInput.value = '';
        } else {
          showStatusMsg(statusMsg, json.message || 'Registration failed.', 'error');
        }
      } catch (err) {
        console.error('Registration error:', err);
        showStatusMsg(statusMsg, 'Failed to connect to authentication server.', 'error');
      }
    });
  }
  
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('tapfill_shopkeeper_mobile');
      localStorage.removeItem('tapfill_shopkeeper_name');
      checkShopkeeperSession();
    });
  }
}
