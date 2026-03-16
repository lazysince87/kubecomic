// ─── State ──────────────────────────────────────────────
const API = window.location.origin;
let editingId = null;

// ─── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  checkHealth();
  loadComics();
  setInterval(checkHealth, 15000);
});

// ─── Health Check ───────────────────────────────────────
async function checkHealth() {
  try {
    const res = await fetch(`${API}/health`);
    const data = await res.json();
    const dot = document.getElementById('health-indicator');
    dot.classList.toggle('healthy', data.status === 'healthy');
    dot.title = `API: ${data.status} | DB: ${data.database}`;
    document.getElementById('stat-db').textContent = data.database === 'connected' ? '✓' : '✗';
  } catch {
    document.getElementById('health-indicator').classList.remove('healthy');
    document.getElementById('stat-db').textContent = '✗';
  }
}

// ─── Load Comics ────────────────────────────────────────
async function loadComics() {
  const grid = document.getElementById('comics-grid');
  const empty = document.getElementById('empty-state');

  try {
    const res = await fetch(`${API}/api/comics`);
    const data = await res.json();
    const comics = data.comics || [];

    // Update stats
    document.getElementById('stat-total').textContent = comics.length;
    document.getElementById('stat-published').textContent = comics.filter(c => c.status === 'published').length;
    document.getElementById('stat-drafts').textContent = comics.filter(c => c.status === 'draft').length;

    if (comics.length === 0) {
      grid.style.display = 'none';
      empty.style.display = 'block';
      return;
    }

    grid.style.display = 'grid';
    empty.style.display = 'none';

    grid.innerHTML = comics.map((comic, i) => `
      <div class="comic-card" style="animation-delay: ${i * 0.08}s">
        ${comic.thumbnailUrl
          ? `<img class="comic-card-thumb" src="${comic.thumbnailUrl}" alt="${comic.chapterTitle}" onerror="this.outerHTML='<div class=\\'comic-card-thumb-placeholder\\'>📖</div>'" />`
          : `<div class="comic-card-thumb-placeholder">📖</div>`
        }
        <div class="comic-card-body">
          <div class="comic-card-meta">
            <span class="comic-chapter-num">Chapter ${comic.chapter}</span>
            <span class="status-badge status-${comic.status}">${comic.status}</span>
          </div>
          <h3 class="comic-card-title">${escapeHtml(comic.chapterTitle)}</h3>
          <p class="comic-card-series">${escapeHtml(comic.title)}</p>
          ${comic.synopsis ? `<p class="comic-card-synopsis">${escapeHtml(comic.synopsis)}</p>` : ''}
          <div class="comic-card-footer">
            <div class="comic-card-info">
              <span>✍️ ${escapeHtml(comic.author || 'Unknown')}</span>
              <span>📄 ${comic.pages || 0}p</span>
            </div>
            <div class="comic-card-actions">
              <button class="btn btn-ghost btn-sm" onclick="editComic('${comic._id}')">Edit</button>
              <button class="btn btn-danger btn-sm" onclick="deleteComic('${comic._id}')">Delete</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    grid.innerHTML = `<div class="loading-state"><p>Failed to load comics. Is the API running?</p></div>`;
  }
}

// ─── Modal Controls ─────────────────────────────────────
function openModal() {
  editingId = null;
  document.getElementById('modal-title').textContent = 'New Comic Chapter';
  document.getElementById('btn-submit').textContent = 'Create Chapter';
  document.getElementById('comic-form').reset();
  document.getElementById('form-id').value = '';
  document.getElementById('file-preview').style.display = 'none';
  document.getElementById('file-upload-content').style.display = 'block';
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('modal-overlay').classList.remove('open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// ─── Image Preview ──────────────────────────────────────
function previewImage(input) {
  const preview = document.getElementById('file-preview');
  const content = document.getElementById('file-upload-content');
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.style.display = 'block';
      content.style.display = 'none';
    };
    reader.readAsDataURL(input.files[0]);
  }
}

// ─── Form Submit (Create/Update) ────────────────────────
async function handleSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);
  const id = document.getElementById('form-id').value;

  try {
    const url = id ? `${API}/api/comics/${id}` : `${API}/api/comics`;
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, { method, body: formData });
    if (!res.ok) throw new Error('Request failed');

    showToast(id ? 'Chapter updated!' : 'Chapter created!', 'success');
    closeModal();
    loadComics();
  } catch (err) {
    showToast('Something went wrong. Try again.', 'error');
  }
}

// ─── Edit Comic ─────────────────────────────────────────
async function editComic(id) {
  try {
    const res = await fetch(`${API}/api/comics/${id}`);
    const comic = await res.json();

    document.getElementById('form-id').value = comic._id;
    document.getElementById('form-title').value = comic.title || '';
    document.getElementById('form-chapter').value = comic.chapter || '';
    document.getElementById('form-chapterTitle').value = comic.chapterTitle || '';
    document.getElementById('form-author').value = comic.author || '';
    document.getElementById('form-pages').value = comic.pages || '';
    document.getElementById('form-synopsis').value = comic.synopsis || '';
    document.getElementById('form-status').value = comic.status || 'draft';
    document.getElementById('form-releaseDate').value = comic.releaseDate || '';

    if (comic.thumbnailUrl) {
      document.getElementById('file-preview').src = comic.thumbnailUrl;
      document.getElementById('file-preview').style.display = 'block';
      document.getElementById('file-upload-content').style.display = 'none';
    } else {
      document.getElementById('file-preview').style.display = 'none';
      document.getElementById('file-upload-content').style.display = 'block';
    }

    document.getElementById('modal-title').textContent = 'Edit Chapter';
    document.getElementById('btn-submit').textContent = 'Save Changes';
    document.getElementById('modal-overlay').classList.add('open');
  } catch {
    showToast('Failed to load comic details', 'error');
  }
}

// ─── Delete Comic ───────────────────────────────────────
async function deleteComic(id) {
  if (!confirm('Delete this chapter?')) return;
  try {
    await fetch(`${API}/api/comics/${id}`, { method: 'DELETE' });
    showToast('Chapter deleted', 'success');
    loadComics();
  } catch {
    showToast('Failed to delete', 'error');
  }
}

// ─── Toast Notification ─────────────────────────────────
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ─── Helpers ────────────────────────────────────────────
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
