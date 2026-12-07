// ==========================================================================
// DIGITAL SCHOOL ECOSYSTEM (VANILLA EDITION)
// SPA View Module: Gate Pass Management & Electronic Checkpoints
// ==========================================================================

import {
  getGatePasses,
  subscribeToGatePasses,
  createGatePass,
  approveGatePass,
  useGatePass,
} from '../services/gate-pass-service.js';
import { getStudents } from '../services/student-service.js';
import { getCurrentUser } from '../auth.js';
import { DEFAULT_SCHOOL_ID } from '../services/school-service.js';
import { showToast } from '../components.js';
import { formatArabicCount } from '../utils/arabic-plural.js';
import { exportToCsv, printOfficialDocument } from '../utils/export-utils.js';

let isInitialized = false;
let passesList = [];
let allStudents = [];
let unsubscribeGatePasses = null;
let activeSchoolId = DEFAULT_SCHOOL_ID;
let activeUser = null;

export async function renderGatePassView(container) {
  activeUser = getCurrentUser();
  activeSchoolId = activeUser?.schoolId || DEFAULT_SCHOOL_ID;
  if (!isInitialized) {
    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: var(--space-5);">
        <!-- Page Title & Actions -->
        <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-4);">
          <div>
            <h1 style="font-size: var(--text-2xl); font-weight: 800; color: var(--color-primary-950); margin-bottom: 2px;">
              🚪 أذونات وبوابات الخروج المبكر المؤمنة
            </h1>
            <p style="font-size: var(--text-sm); color: var(--text-muted); margin: 0;">
              إصدار تصاريح الخروج الاستثنائية للطلاب، الاعتماد الإداري، والتحقق الأمني بالبوابة.
            </p>
          </div>
          <div style="display: flex; gap: var(--space-2); flex-wrap: wrap;">
            <button type="button" id="gp-export-csv-btn" class="btn btn-outline btn-sm">📥 تصدير Excel</button>
            <button type="button" id="gp-print-btn" class="btn btn-outline btn-sm">🖨️ طباعة</button>
            <button type="button" id="gp-open-create-btn" class="btn btn-primary btn-md" style="font-weight: 700;">
              + إصدار تصريح خروج جديد
            </button>
          </div>
        </div>

        <!-- Issue Gate Pass Panel (Collapsible) -->
        <div class="panel" id="gp-create-panel" style="display: none; border-inline-start: 4px solid var(--color-primary-800);">
          <div class="panel-header" style="display: flex; justify-content: space-between; align-items: center;">
            <h3 class="panel-title" style="margin: 0;">طلب إصدار تصريح خروج مبكر</h3>
            <button type="button" class="btn btn-sm" id="gp-close-create-btn">✕ إغلاق</button>
          </div>
          <div class="panel-body">
            <form id="gp-new-pass-form">
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: var(--space-4); margin-bottom: var(--space-4);">
                <div class="form-group">
                  <label class="form-label" for="gp-stu-select">الطالب المصرح له *</label>
                  <select id="gp-stu-select" class="form-control" required></select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="gp-reason">سبب الخروج المبكر *</label>
                  <select id="gp-reason" class="form-control" required>
                    <option value="ظرف صحي طارئ بعيادة المدرسة">ظرف صحي طارئ بعيادة المدرسة 🏥</option>
                    <option value="استدعاء ولي الأمر للحضور والمرافقة">استدعاء ولي الأمر للحضور والمرافقة 👨‍👦</option>
                    <option value="مهمة رسمية أو مسابقة مدرسية معتمدة">مهمة رسمية أو مسابقة مدرسية معتمدة 🏆</option>
                    <option value="إذن إداري استثنائي بموافقة المدير">إذن إداري استثنائي بموافقة المدير 👑</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="gp-companion">المرافق أثناء الخروج *</label>
                  <input type="text" id="gp-companion" class="form-control" required placeholder="مثال: ولي الأمر شخصياً، مشرف النشاط...">
                </div>
              </div>

              <div style="display: flex; justify-content: flex-end;">
                <button type="submit" class="btn btn-primary btn-md">
                  اعتماد وإصدار التصريح فورياً
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Passes Table Panel -->
        <div class="panel" style="padding: 0; overflow: hidden;">
          <div class="panel-header" style="display: flex; justify-content: space-between; align-items: center;">
            <h3 class="panel-title" style="margin: 0;">سجل تصاريح الخروج لليوم</h3>
            <span id="gp-count-badge" class="badge badge-accent">0 تصاريح</span>
          </div>
          <div class="table-wrap" style="border: none;">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width: 140px;">رقم التصريح</th>
                  <th>اسم الطالب</th>
                  <th>السبب</th>
                  <th>المرافق</th>
                  <th>الحالة</th>
                  <th style="text-align: center; width: 140px;">إجراءات البوابة</th>
                </tr>
              </thead>
              <tbody id="gp-passes-tbody"></tbody>
            </table>
          </div>
          <div id="gp-empty-state" class="empty-state" style="display: none; padding: var(--space-8);">
            <div class="empty-state-icon">🚪</div>
            <h4 class="empty-state-title">لا توجد تصاريح خروج مسجلة لليوم</h4>
            <p class="empty-state-desc">جميع الطلاب متواجدون داخل الفصول وفق الجدول المدرسي الطبيعي.</p>
          </div>
        </div>
      </div>
    `;

    bindGatePassEvents(container);
    isInitialized = true;
  }

  try {
    await loadGatePassData(activeSchoolId);
  } catch (error) {
    const tbody = container.querySelector('#gp-passes-tbody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="6" role="status" style="padding:var(--space-5);text-align:center;color:var(--color-danger-text);">${error.message || 'تعذر تحميل تصاريح الخروج من الخادم.'}</td></tr>`;
    showToast(error.message || 'تعذر تحميل تصاريح الخروج.', 'error');
    return;
  }
  if (!unsubscribeGatePasses) {
    unsubscribeGatePasses = subscribeToGatePasses((passes) => {
      passesList = passes;
      renderPassesTable();
    }, (error) => {
      showToast(`تعذر تحديث تصاريح الخروج مباشرة: ${error.message || 'تحقق من الاتصال والصلاحيات.'}`, 'error');
    }, activeSchoolId);
  }
}

async function loadGatePassData(schoolId) {
  passesList = await getGatePasses(schoolId);
  allStudents = (await getStudents(schoolId)) || [];

  const badge = document.getElementById('gp-count-badge');
  if (badge) badge.textContent = formatArabicCount(passesList.length, { zero: '0 تصريح', one: 'تصريح', two: 'تصريحان', few: 'تصاريح', many: 'تصريحًا' });

  const stuSelect = document.getElementById('gp-stu-select');
  if (stuSelect) {
    stuSelect.innerHTML = allStudents.map(s => `
      <option value="${s.code}" data-name="${s.name}" data-parent="${s.parentInfo?.parentName || ''}">
        ${s.name} (${s.code} - ${s.grade || 'أولى ثانوي'})
      </option>
    `).join('');
  }

  const canCreate = ['student_affairs', 'director', 'super_admin'].includes(activeUser?.role);
  const createButton = document.getElementById('gp-open-create-btn');
  if (createButton) createButton.hidden = !canCreate;

  renderPassesTable();
}

function renderPassesTable() {
  const tbody = document.getElementById('gp-passes-tbody');
  const emptyState = document.getElementById('gp-empty-state');
  if (!tbody) return;

  if (passesList.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'flex';
    return;
  }

  emptyState.style.display = 'none';
  tbody.innerHTML = passesList.map((p) => {
    let statusBadge = '<span class="badge badge-warning">قيد المراجعة</span>';
    if (p.status === 'approved') statusBadge = '<span class="badge badge-success">معتمد للخروج ✓</span>';
    if (p.status === 'used') statusBadge = '<span class="badge badge-default">تم الخروج من البوابة</span>';
    if (p.status === 'rejected') statusBadge = '<span class="badge badge-danger">مرفوض ✗</span>';

    return `
      <tr>
        <td style="font-family: var(--font-mono); font-weight: 700; font-size: 11px;">
          ${p.passNumber || p.id}
        </td>
        <td>
          <strong style="font-size: var(--text-xs); color: var(--color-primary-950);">${p.studentName}</strong>
          <div style="font-size: 11px; color: var(--text-muted);">كود: <code>${p.studentCode}</code></div>
        </td>
        <td style="font-size: var(--text-xs); color: var(--text-secondary);">${p.reason || p.reasonLabel || '—'}</td>
        <td style="font-size: var(--text-xs);">${p.companionName || 'ولي الأمر'}</td>
        <td>${statusBadge}</td>
        <td style="text-align: center;">
          ${p.status === 'approved' && ['tech_specialist', 'director', 'super_admin'].includes(activeUser?.role) ? `
            <button type="button" class="btn btn-outline btn-sm use-pass-btn" data-id="${p.id}" style="padding: 2px 8px; font-size: 11px; color: var(--color-success-solid);">
              🚶 إتمام الخروج
            </button>
          ` : (p.status === 'pending' && ['student_affairs', 'director', 'super_admin'].includes(activeUser?.role) ? `
            <button type="button" class="btn btn-primary btn-sm approve-pass-btn" data-id="${p.id}" style="padding: 2px 8px; font-size: 11px;">
              ✓ اعتماد
            </button>
          ` : `<span style="font-size: 11px; color: var(--text-muted);">${p.status === 'pending' ? 'قيد المراجعة' : 'مغلق'}</span>`)}
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.approve-pass-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const passId = btn.dataset.id;
      try {
        await approveGatePass(passId, activeUser?.displayName || 'مدير المدرسة', activeSchoolId);
        passesList = passesList.map((entry) => entry.id === passId ? { ...entry, status: 'approved' } : entry);
        renderPassesTable();
        showToast('تم اعتماد التصريح على خادم المدرسة.');
      } catch (error) {
        btn.disabled = false;
        showToast(error.message || 'تعذر اعتماد التصريح.', 'error');
      }
    });
  });

  tbody.querySelectorAll('.use-pass-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const passId = btn.dataset.id;
      try {
        await useGatePass(passId, activeSchoolId);
        passesList = passesList.map((entry) => entry.id === passId ? { ...entry, status: 'used' } : entry);
        renderPassesTable();
        showToast('تم تسجيل الخروج من البوابة على خادم المدرسة.');
      } catch (error) {
        btn.disabled = false;
        showToast(error.message || 'تعذر تأكيد الخروج.', 'error');
      }
    });
  });
}

function bindGatePassEvents(container) {
  const openBtn = document.getElementById('gp-open-create-btn');
  const panel = document.getElementById('gp-create-panel');
  const closeBtn = document.getElementById('gp-close-create-btn');
  const form = document.getElementById('gp-new-pass-form');

  openBtn.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  });
  document.getElementById('gp-export-csv-btn')?.addEventListener('click', () => {
    exportToCsv(
      'سجل_تصاريح_الخروج',
      ['رقم التصريح', 'اسم الطالب', 'كود الطالب', 'السبب', 'المرافق', 'الحالة'],
      passesList.map((p) => [p.passNumber || p.id, p.studentName, p.studentCode, p.reason || p.reasonLabel || '', p.companionName || 'ولي الأمر', p.status || 'pending'])
    );
  });
  document.getElementById('gp-print-btn')?.addEventListener('click', async () => {
    await printOfficialDocument({
      title: 'سجل أذونات وتصاريح الخروج المبكر',
      subtitle: `إجمالي السجلات: ${passesList.length}`,
      tableHeaders: ['رقم التصريح', 'اسم الطالب', 'كود الطالب', 'السبب', 'المرافق', 'الحالة'],
      tableRows: passesList.map((p) => [p.passNumber || p.id, p.studentName, p.studentCode, p.reason || p.reasonLabel || '—', p.companionName || 'ولي الأمر', p.status || 'pending']),
    });
  });
  closeBtn.addEventListener('click', () => { panel.style.display = 'none'; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const stuSelect = document.getElementById('gp-stu-select');
    const opt = stuSelect.options[stuSelect.selectedIndex];

    try {
      await createGatePass({
        studentCode: stuSelect.value,
        studentName: opt.dataset.name,
        reason: document.getElementById('gp-reason').value,
        companionName: document.getElementById('gp-companion').value.trim(),
        destination: 'منزل الطالب',
        expectedReturnTime: '',
      }, activeSchoolId);
      form.reset();
      panel.style.display = 'none';
      showToast('✓ تم إصدار تصريح الخروج وتوثيقه بنجاح.');
      await loadGatePassData();
    } catch (err) {
      showToast(err.message || 'حدث خطأ أثناء إصدار التصريح.', 'error');
    }
  });
}

