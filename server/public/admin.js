const API_BASE = '';
let applicantsList = []; // Global store for loaded applicants

document.addEventListener('DOMContentLoaded', () => {
  // Check existing session
  checkSession();

  // Bind Login form
  const loginForm = document.getElementById('admin-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', handleLoginSubmit);
  }

  // Bind Logout button
  const logoutBtn = document.getElementById('btn-admin-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }

  // Set up Event Listeners for the Admin Dashboard
  setupFormToggles();
  setupFormSubmission();
  setupSearch();
  setupJSONAutofill();
});

// ==================== SESSION & LOGIN ====================

async function checkSession() {
  const savedPass = sessionStorage.getItem('tapfill_admin_password');
  if (!savedPass) {
    showLoginOverlay(true);
    return;
  }

  // Verify stored passcode
  const verified = await verifyPasscode(savedPass);
  if (verified) {
    showLoginOverlay(false);
    loadView('list');
  } else {
    sessionStorage.removeItem('tapfill_admin_password');
    showLoginOverlay(true);
  }
}

async function verifyPasscode(password) {
  try {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    return res.ok;
  } catch (error) {
    console.error('Auth check failed:', error);
    return false;
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const passwordInput = document.getElementById('admin-password-input');
  const errorMsg = document.getElementById('login-error-msg');
  
  if (!passwordInput || !errorMsg) return;
  
  const password = passwordInput.value;
  errorMsg.classList.add('hidden');

  const success = await verifyPasscode(password);
  if (success) {
    sessionStorage.setItem('tapfill_admin_password', password);
    passwordInput.value = '';
    showLoginOverlay(false);
    loadView('list');
  } else {
    errorMsg.innerText = 'Invalid passcode. Please try again.';
    errorMsg.classList.remove('hidden');
    passwordInput.focus();
  }
}

function handleLogout() {
  sessionStorage.removeItem('tapfill_admin_password');
  showLoginOverlay(true);
  applicantsList = [];
}

function showLoginOverlay(show) {
  const overlay = document.getElementById('admin-login-overlay');
  const panel = document.getElementById('admin-content-panel');
  
  if (show) {
    if (overlay) overlay.classList.remove('hidden');
    if (panel) panel.classList.add('hidden');
  } else {
    if (overlay) overlay.classList.add('hidden');
    if (panel) panel.classList.remove('hidden');
  }
}

function getAdminHeader() {
  return {
    'Content-Type': 'application/json',
    'x-admin-password': sessionStorage.getItem('tapfill_admin_password') || ''
  };
}

// ==================== DEVICE ID MANAGEMENT (DEPRECATED) ====================

// ==================== TABS NAVIGATION ====================

function loadView(viewName) {
  const views = ['list', 'add', 'shopkeepers', 'settings'];
  
  // Hide all views
  views.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.classList.add('hidden');
    
    // Remove active styles from nav items
    const navBtn = document.getElementById(`nav-${v}`);
    if (navBtn) {
      navBtn.className = 'itl-nav-item px-5 py-2.5 rounded-lg font-bold text-sm flex items-center gap-2 transition cursor-pointer select-none text-slate-600 hover:bg-slate-100 w-full sm:w-auto justify-center sm:justify-start';
    }
  });
  
  // Show active view
  const activeViewEl = document.getElementById(`view-${viewName}`);
  if (activeViewEl) activeViewEl.classList.remove('hidden');
  
  // Apply active style to current nav item
  const activeNavBtn = document.getElementById(`nav-${viewName}`);
  if (activeNavBtn) {
    activeNavBtn.className = 'itl-nav-item px-5 py-2.5 rounded-lg font-bold text-sm flex items-center gap-2 transition cursor-pointer select-none bg-emerald-600 text-white shadow-md w-full sm:w-auto justify-center sm:justify-start';
  }
  
  // View specific logic
  if (viewName === 'list') {
    fetchApplicants();
  } else if (viewName === 'shopkeepers') {
    fetchShopkeepers();
  }
}

// ==================== FORM CONDITIONAL TOGGLES ====================

function setupFormToggles() {
  // Marital Status Spouse Toggle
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

  // Identity field helper toggler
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

  // Permanent Address Match Toggle
  const permCheckbox = document.getElementById('field_is_permanent_same');
  const permFieldsWrapper = document.getElementById('permanent_fields_wrapper');
  if (permCheckbox && permFieldsWrapper) {
    permCheckbox.addEventListener('change', () => {
      const inputs = permFieldsWrapper.querySelectorAll('input, select');
      if (permCheckbox.checked) {
        permFieldsWrapper.classList.add('opacity-40', 'pointer-events-none');
        inputs.forEach(el => {
          el.removeAttribute('required');
        });
        syncPermanentAddress();
      } else {
        permFieldsWrapper.classList.remove('opacity-40', 'pointer-events-none');
        inputs.forEach(el => {
          el.setAttribute('required', 'true');
        });
      }
    });
  }

  // Address Event Listeners for live sync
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

  // Graduation Fields Toggle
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

  // Masters Fields Toggle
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

// ==================== LIST APPLICANTS WORKFLOW ====================

async function fetchApplicants() {
  const tbody = document.getElementById('applicants-table-body');
  const noMsg = document.getElementById('no-applicants-msg');
  if (!tbody) return;
  
  tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-slate-500 font-bold"><span class="inline-block w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mr-2"></span>Loading registry...</td></tr>';
  noMsg.classList.add('hidden');
  
  try {
    const res = await fetch(`${API_BASE}/api/profiles`, {
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      applicantsList = json.data;
      renderApplicants(applicantsList);
    } else {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-red-500 font-bold">Failed to load profiles: ${json.message}</td></tr>`;
    }
  } catch (error) {
    console.error('Fetch applicants error:', error);
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-red-500 font-bold">Failed to connect to backend server.</td></tr>';
  }
}

function renderApplicants(list) {
  const tbody = document.getElementById('applicants-table-body');
  const noMsg = document.getElementById('no-applicants-msg');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  if (list.length === 0) {
    noMsg.classList.remove('hidden');
    return;
  }
  
  noMsg.classList.add('hidden');
  
  list.forEach(app => {
    const row = document.createElement('tr');
    row.className = 'hover:bg-slate-50 transition border-b border-slate-100';
    
    const sscHscInfo = `
      <div class="text-xs">
        <span class="font-semibold text-slate-700">SSC:</span> Roll ${app.ssc_roll || 'N/A'} (${app.ssc_board || 'N/A'}, ${app.ssc_year || 'N/A'})
      </div>
      <div class="text-xs">
        <span class="font-semibold text-slate-700">HSC:</span> Roll ${app.hsc_roll || 'N/A'} (${app.hsc_board || 'N/A'}, ${app.hsc_year || 'N/A'})
      </div>
    `;
    
    const gradInfo = app.gra_exam ? `
      <div class="text-xs font-semibold text-slate-800">${app.gra_exam}</div>
      <div class="text-[10px] text-slate-400">${app.gra_institute} (${app.gra_year})</div>
    ` : '<span class="text-xs text-slate-400 font-medium">None</span>';

    row.innerHTML = `
      <td class="px-4 py-3.5 align-middle">
        <div class="font-bold text-slate-900">${app.name || 'N/A'}</div>
        <div class="text-[10px] text-slate-400 font-medium">Bangla: ${app.name_bn || 'N/A'}</div>
      </td>
      <td class="px-4 py-3.5 align-middle whitespace-nowrap">
        <div class="flex items-center gap-1.5 font-mono font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-xs w-fit">
          <span>${app.mobileNo}</span>
          <button onclick="copyToClipboard('${app.mobileNo}')" class="text-slate-400 hover:text-emerald-600 transition" title="Copy Number">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
          </button>
        </div>
      </td>
      <td class="px-4 py-3.5 align-middle">
        ${sscHscInfo}
      </td>
      <td class="px-4 py-3.5 align-middle">
        ${gradInfo}
      </td>
      <td class="px-4 py-3.5 align-middle font-semibold text-xs text-slate-700">
        ${app.createdBy || 'System/Admin'}
      </td>
      <td class="px-4 py-3.5 align-middle text-right whitespace-nowrap">
        <div class="flex gap-2 justify-end">
          <button onclick="previewApplicant('${app._id}')" class="bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 px-2.5 py-1.5 text-xs font-bold rounded-lg transition" title="View Details">
            Preview
          </button>
          <button onclick="editApplicant('${app._id}')" class="bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white border border-blue-200 px-2.5 py-1.5 text-xs font-bold rounded-lg transition" title="Edit Profile">
            Edit
          </button>
          <button onclick="showDeleteModal('${app._id}')" class="bg-red-50 text-red-700 hover:bg-red-600 hover:text-white border border-red-200 px-2.5 py-1.5 text-xs font-bold rounded-lg transition" title="Delete Profile">
            Delete
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

// ==================== SEARCH WORKFLOW ====================

function setupSearch() {
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.toLowerCase().trim();
      if (!q) {
        renderApplicants(applicantsList);
        return;
      }
      
      const filtered = applicantsList.filter(app => {
        const name = (app.name || '').toLowerCase();
        const nameBn = (app.name_bn || '').toLowerCase();
        const mobile = (app.mobileNo || '');
        return name.includes(q) || nameBn.includes(q) || mobile.includes(q);
      });
      renderApplicants(filtered);
    });
  }
}

// ==================== CREATE / EDIT APPLICANT SUBMISSION ====================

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
    
    const payload = {};
    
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
        alert('Applicant profile saved successfully!');
        resetForm();
        loadView('list');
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
  const titleEl = document.getElementById('form_title');
  const editIdEl = document.getElementById('edit_profile_id');
  const formMsg = document.getElementById('form_msg');
  
  if (form) form.reset();
  if (titleEl) titleEl.innerText = 'Add New Applicant';
  if (editIdEl) editIdEl.value = '';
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

// ==================== EDIT WORKFLOW ====================

async function editApplicant(id) {
  try {
    const res = await fetch(`${API_BASE}/api/profiles/${id}`, {
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      const data = json.data;
      
      loadView('add');
      
      document.getElementById('form_title').innerText = `Edit Applicant: ${data.name || data.mobile}`;
      document.getElementById('edit_profile_id').value = data._id;
      
      const form = document.getElementById('itl_job_form');
      
      Object.keys(data).forEach(key => {
        const input = form.querySelector(`[name="f[${key}]"]`);
        if (input) {
          input.value = data[key] || '';
        }
      });
      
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
    } else {
      alert(`Failed to load profile for editing: ${json.message}`);
    }
  } catch (error) {
    console.error('Edit load error:', error);
    alert('Failed to connect to the backend server to load applicant data.');
  }
}

// ==================== DELETE WORKFLOW ====================

function showDeleteModal(id) {
  document.getElementById('delete_target_id').value = id;
  const modal = document.getElementById('deleteModal');
  if (modal) modal.classList.remove('hidden');
}

async function confirmDelete() {
  const id = document.getElementById('delete_target_id').value;
  if (!id) return;
  
  try {
    const res = await fetch(`${API_BASE}/api/profiles/${id}`, {
      method: 'DELETE',
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      closeModal('deleteModal');
      fetchApplicants();
    } else {
      alert(`Delete failed: ${json.message}`);
    }
  } catch (error) {
    console.error('Delete error:', error);
    alert('Failed to communicate with server to delete.');
  }
}

// ==================== PREVIEW WORKFLOW ====================

async function previewApplicant(id) {
  const modalBody = document.getElementById('modalBody');
  if (!modalBody) return;
  
  modalBody.innerHTML = '<div class="text-center py-12"><span class="inline-block w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mr-2"></span>Loading details...</div>';
  const modal = document.getElementById('previewModal');
  if (modal) modal.classList.remove('hidden');
  
  try {
    const res = await fetch(`${API_BASE}/api/profiles/${id}`, {
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      const data = json.data;
      
      modalBody.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 border-b pb-4">
          <div><h4 class="text-xs font-bold text-slate-400 uppercase">Applicant Name</h4><p class="font-bold text-slate-800 text-base">${data.name || 'N/A'}</p></div>
          <div><h4 class="text-xs font-bold text-slate-400 uppercase">Name (Bangla)</h4><p class="font-semibold text-slate-700">${data.name_bn || 'N/A'}</p></div>
          <div><h4 class="text-xs font-bold text-slate-400 uppercase">Mobile (Unique ID)</h4><p class="font-mono font-bold text-emerald-700">${data.mobileNo || 'N/A'}</p></div>
          <div><h4 class="text-xs font-bold text-slate-400 uppercase">Email</h4><p class="font-medium text-slate-700">${data.email || 'N/A'}</p></div>
        </div>
        
        <div class="grid grid-cols-2 md:grid-cols-3 gap-4 border-b py-4">
          <div><h4 class="text-xs text-slate-400">Father's Name</h4><p class="font-semibold text-slate-700">${data.father || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Mother's Name</h4><p class="font-semibold text-slate-700">${data.mother || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Date of Birth</h4><p class="font-semibold text-slate-700">${data.dob || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Religion</h4><p class="font-semibold text-slate-700">${data.religion || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Gender</h4><p class="font-semibold text-slate-700">${data.gender || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Marital Status</h4><p class="font-semibold text-slate-700">${data.marital_status || 'N/A'} ${data.spouse_name ? `(${data.spouse_name})` : ''}</p></div>
          <div><h4 class="text-xs text-slate-400">Quota</h4><p class="font-semibold text-slate-700">${data.quota || 'N/A'}</p></div>
          <div><h4 class="text-xs text-slate-400">Dept. Status</h4><p class="font-semibold text-slate-700">${data.dep_status || 'N/A'}</p></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 border-b py-4">
          <div><h4 class="text-xs text-slate-400">NID</h4><p class="font-semibold text-slate-700">${data.nid || 'No'} ${data.nid_no ? `(${data.nid_no})` : ''}</p></div>
          <div><h4 class="text-xs text-slate-400">Birth Reg</h4><p class="font-semibold text-slate-700">${data.breg || 'No'} ${data.breg_no ? `(${data.breg_no})` : ''}</p></div>
          <div><h4 class="text-xs text-slate-400">Passport</h4><p class="font-semibold text-slate-700">${data.passport || 'No'} ${data.passport_no ? `(${data.passport_no})` : ''}</p></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 border-b py-4">
          <div class="bg-slate-50 p-3 rounded-lg border border-slate-100">
            <h5 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Present Address</h5>
            <p class="text-xs leading-relaxed text-slate-600">
              C/O: ${data.present_careof || 'N/A'}<br>
              Vill: ${data.present_village || 'N/A'}<br>
              Upazila: ${data.present_upazila || 'N/A'}, District: ${data.present_district || 'N/A'}<br>
              Post: ${data.present_post || 'N/A'} - ${data.present_postcode || 'N/A'}
            </p>
          </div>
          <div class="bg-slate-50 p-3 rounded-lg border border-slate-100">
            <h5 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Permanent Address</h5>
            <p class="text-xs leading-relaxed text-slate-600">
              C/O: ${data.permanent_careof || 'N/A'}<br>
              Vill: ${data.permanent_village || 'N/A'}<br>
              Upazila: ${data.permanent_upazila || 'N/A'}, District: ${data.permanent_district || 'N/A'}<br>
              Post: ${data.permanent_post || 'N/A'} - ${data.permanent_postcode || 'N/A'}
            </p>
          </div>
        </div>

        <div class="space-y-3 py-4">
          <h5 class="text-xs font-bold text-slate-400 uppercase">Education Credentials</h5>
          
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs">
              <span class="font-bold text-emerald-800 block mb-1">SSC (${data.ssc_exam || 'N/A'})</span>
              Board: ${data.ssc_board || 'N/A'} | Roll: ${data.ssc_roll || 'N/A'}<br>
              Group: ${data.ssc_group || 'N/A'} | Year: ${data.ssc_year || 'N/A'}<br>
              Result: ${data.ssc_result || 'N/A'} (${data.ssc_result_type || 'N/A'})
            </div>
            
            <div class="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs">
              <span class="font-bold text-emerald-800 block mb-1">HSC (${data.hsc_exam || 'N/A'})</span>
              Board: ${data.hsc_board || 'N/A'} | Roll: ${data.hsc_roll || 'N/A'}<br>
              Group: ${data.hsc_group || 'N/A'} | Year: ${data.hsc_year || 'N/A'}<br>
              Result: ${data.hsc_result || 'N/A'} (${data.hsc_result_type || 'N/A'})
            </div>

            ${data.gra_exam ? `
            <div class="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs col-span-1 sm:col-span-2">
              <span class="font-bold text-emerald-800 block mb-1">Graduation (${data.gra_exam || 'N/A'})</span>
              Major: ${data.gra_subject || 'N/A'} | Institute: ${data.gra_institute || 'N/A'}<br>
              Passing Year: ${data.gra_year || 'N/A'} | Duration: ${data.gra_duration || 'N/A'}<br>
              Result: ${data.gra_result || 'N/A'} (${data.gra_result_type || 'N/A'})
            </div>
            ` : ''}

            ${data.mas_exam ? `
            <div class="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs col-span-1 sm:col-span-2">
              <span class="font-bold text-emerald-800 block mb-1">Masters (${data.mas_exam || 'N/A'})</span>
              Major: ${data.mas_subject || 'N/A'} | Institute: ${data.mas_institute || 'N/A'}<br>
              Passing Year: ${data.mas_year || 'N/A'} | Duration: ${data.mas_duration || 'N/A'}<br>
              Result: ${data.mas_result || 'N/A'} (${data.mas_result_type || 'N/A'})
            </div>
            ` : ''}
          </div>
        </div>
      `;
    } else {
      modalBody.innerHTML = `<div class="text-center py-12 text-red-500 font-bold">Failed to load preview details: ${json.message}</div>`;
    }
  } catch (error) {
    console.error('Preview error:', error);
    modalBody.innerHTML = '<div class="text-center py-12 text-red-500 font-bold">Failed to connect to backend server.</div>';
  }
}

// ==================== JSON AUTOFILL WORKFLOW ====================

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

        Object.keys(cleanData).forEach(key => {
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

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('hidden');
}

function showStatusMsg(el, message, type) {
  if (!el) return;
  el.className = 'text-xs font-bold mt-1.5 block';
  el.innerText = message;
  
  if (type === 'error') el.classList.add('text-red-600');
  else if (type === 'success') el.classList.add('text-emerald-600');
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    alert('Copied to clipboard: ' + text);
  }).catch(err => {
    console.error('Failed to copy:', err);
  });
}

// ==================== LIST SHOPKEEPERS WORKFLOW ====================

async function fetchShopkeepers() {
  const tbody = document.getElementById('shopkeepers-table-body');
  const noMsg = document.getElementById('no-shopkeepers-msg');
  if (!tbody) return;
  
  tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-slate-500 font-bold"><span class="inline-block w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mr-2"></span>Loading shopkeepers...</td></tr>';
  noMsg.classList.add('hidden');
  
  try {
    const res = await fetch(`${API_BASE}/api/admin/shopkeepers`, {
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      renderShopkeepers(json.data);
    } else {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-red-500 font-bold">Failed to load shopkeepers: ${json.message}</td></tr>`;
    }
  } catch (error) {
    console.error('Fetch shopkeepers error:', error);
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-red-500 font-bold">Failed to connect to backend server.</td></tr>';
  }
}

function renderShopkeepers(list) {
  const tbody = document.getElementById('shopkeepers-table-body');
  const noMsg = document.getElementById('no-shopkeepers-msg');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  if (list.length === 0) {
    noMsg.classList.remove('hidden');
    return;
  }
  
  noMsg.classList.add('hidden');
  
  list.forEach(shop => {
    const row = document.createElement('tr');
    row.className = 'hover:bg-slate-50 transition border-b border-slate-100';
    
    let statusBadge = '';
    if (shop.status === 'approved') {
      statusBadge = '<span class="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200">Approved</span>';
    } else if (shop.status === 'rejected') {
      statusBadge = '<span class="px-2 py-0.5 text-[10px] font-bold bg-red-100 text-red-800 rounded-full border border-red-200">Rejected</span>';
    } else {
      statusBadge = '<span class="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded-full border border-amber-200 animate-pulse">Pending</span>';
    }
    
    const joinedDate = new Date(shop.createdAt).toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const isPending = shop.status === 'pending';
    const isApproved = shop.status === 'approved';
    const isRejected = shop.status === 'rejected';

    row.innerHTML = `
      <td class="px-4 py-3.5 align-middle">
        <div class="font-bold text-slate-900">${shop.shopName || 'N/A'}</div>
      </td>
      <td class="px-4 py-3.5 align-middle font-mono font-bold text-xs text-slate-800">
        ${shop.mobileNo}
      </td>
      <td class="px-4 py-3.5 align-middle">
        ${statusBadge}
      </td>
      <td class="px-4 py-3.5 align-middle text-xs text-slate-500 font-semibold">
        ${joinedDate}
      </td>
      <td class="px-4 py-3.5 align-middle text-right whitespace-nowrap">
        <div class="flex gap-2 justify-end">
          ${!isApproved ? `
            <button onclick="changeShopkeeperStatus('${shop._id}', 'approved')" class="bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 px-2 py-1 text-xs font-bold rounded transition cursor-pointer" title="Approve">
              Approve
            </button>
          ` : ''}
          ${!isRejected ? `
            <button onclick="changeShopkeeperStatus('${shop._id}', 'rejected')" class="bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white border border-amber-200 px-2 py-1 text-xs font-bold rounded transition cursor-pointer" title="Reject">
              Reject
            </button>
          ` : ''}
          <button onclick="deleteShopkeeper('${shop._id}')" class="bg-red-50 text-red-700 hover:bg-red-600 hover:text-white border border-red-200 px-2 py-1 text-xs font-bold rounded transition cursor-pointer" title="Delete">
            Delete
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

async function changeShopkeeperStatus(id, status) {
  if (!confirm(`Are you sure you want to change status to ${status}?`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/shopkeepers/${id}/status`, {
      method: 'POST',
      headers: {
        ...getAdminHeader(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status })
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      alert(json.message);
      fetchShopkeepers();
    } else {
      alert('Error updating status: ' + json.message);
    }
  } catch (error) {
    console.error('Update status error:', error);
    alert('Failed to connect to backend.');
  }
}

async function deleteShopkeeper(id) {
  if (!confirm('Are you sure you want to delete this shopkeeper? All their registered profiles will also be deleted.')) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/shopkeepers/${id}`, {
      method: 'DELETE',
      headers: getAdminHeader()
    });
    
    if (res.status === 401) {
      handleLogout();
      return;
    }
    
    const json = await res.json();
    if (json.status === 'success') {
      alert(json.message);
      fetchShopkeepers();
    } else {
      alert('Error deleting shopkeeper: ' + json.message);
    }
  } catch (error) {
    console.error('Delete shopkeeper error:', error);
    alert('Failed to connect to backend.');
  }
}

// Expose to window for inline event handlers
window.changeShopkeeperStatus = changeShopkeeperStatus;
window.deleteShopkeeper = deleteShopkeeper;
