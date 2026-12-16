// Script UI: offcanvas sidebar (< 992px), auto-hide flash sukses, cegah klik ganda, dan modal konfirmasi
document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  function tutupSidebar() {
    if (sidebar) sidebar.classList.remove('show');
    if (backdrop) backdrop.classList.remove('show');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }

  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      const terbuka = sidebar.classList.toggle('show');
      if (backdrop) backdrop.classList.toggle('show', terbuka);
      toggleBtn.setAttribute('aria-expanded', terbuka ? 'true' : 'false');
    });
  }

  if (backdrop) {
    backdrop.addEventListener('click', tutupSidebar);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      tutupSidebar();
    }
  });

  // Pesan sukses hilang otomatis setelah 5 detik (pesan error tetap tampil)
  document.querySelectorAll('.alert-success').forEach((el) => {
    setTimeout(() => {
      if (window.bootstrap && window.bootstrap.Alert) {
        window.bootstrap.Alert.getOrCreateInstance(el).close();
      } else {
        el.remove();
      }
    }, 5000);
  });

  // Nonaktifkan tombol submit sesaat setelah form dikirim untuk mencegah klik ganda
  document.querySelectorAll('form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      const alasanInput = form.querySelector('#konfirmasiAlasanInput');
      if (alasanInput && !alasanInput.disabled && alasanInput.value.trim().length < 5) {
        event.preventDefault();
        alasanInput.setCustomValidity('Alasan pembatalan minimal 5 karakter (bukan spasi saja).');
        alasanInput.reportValidity();
        return;
      }
      const tombol = form.querySelector('button[type="submit"]');
      if (tombol) {
        setTimeout(() => {
          tombol.disabled = true;
        }, 0);
      }
    });
  });

  // Terapkan lebar/tinggi dinamis grafik dan progress bar dari atribut data-*
  document.querySelectorAll('[data-progress-width]').forEach((el) => {
    const val = el.getAttribute('data-progress-width');
    if (val !== null) el.style.width = `${val}%`;
  });

  document.querySelectorAll('[data-progress-height]').forEach((el) => {
    const val = el.getAttribute('data-progress-height');
    if (val !== null) el.style.height = `${val}%`;
  });

  // Modal konfirmasi bersama untuk aksi POST (Nonaktifkan, Aktifkan, Hapus, Ubah Status, Arsip)
  const konfirmasiModal = document.getElementById('konfirmasiModal');
  if (konfirmasiModal) {
    konfirmasiModal.addEventListener('show.bs.modal', (event) => {
      const tombol = event.relatedTarget;
      if (!tombol) return;

      const form = document.getElementById('konfirmasiForm');
      const judul = document.getElementById('konfirmasiModalLabel');
      const pesan = document.getElementById('konfirmasiModalPesan');
      const submitBtn = document.getElementById('konfirmasiSubmitBtn');
      const redirectInput = document.getElementById('konfirmasiRedirectTo');
      const statusInput = document.getElementById('konfirmasiStatusBaru');
      const iconWrap = document.getElementById('konfirmasiModalIconWrap');
      const alasanWrap = document.getElementById('konfirmasiAlasanWrap');
      const alasanInput = document.getElementById('konfirmasiAlasanInput');

      const btnClass = tombol.getAttribute('data-btn-class') || 'btn-primary';
      const needAlasan = tombol.getAttribute('data-need-alasan') === '1';

      if (alasanWrap && alasanInput) {
        alasanInput.value = '';
        alasanInput.setCustomValidity('');
        if (needAlasan) {
          alasanWrap.classList.remove('d-none');
          alasanInput.disabled = false;
          alasanInput.required = true;
        } else {
          alasanWrap.classList.add('d-none');
          alasanInput.disabled = true;
          alasanInput.required = false;
        }
      }

      form.setAttribute('action', tombol.getAttribute('data-action') || '');
      judul.textContent = tombol.getAttribute('data-title') || 'Konfirmasi Aksi';
      pesan.textContent = tombol.getAttribute('data-message') || 'Apakah Anda yakin?';
      submitBtn.textContent = tombol.getAttribute('data-btn-text') || 'Ya, Lanjutkan';
      submitBtn.className = `btn ${btnClass}`;

      if (iconWrap) {
        let iconClass = 'modal-icon-circle--warning';
        let biClass = 'bi-exclamation-triangle';
        if (btnClass.includes('danger')) {
          iconClass = 'modal-icon-circle--danger';
          biClass = 'bi-exclamation-octagon';
        } else if (btnClass.includes('success')) {
          iconClass = 'modal-icon-circle--success';
          biClass = 'bi-check-circle';
        } else if (btnClass.includes('primary') || btnClass.includes('info')) {
          iconClass = 'modal-icon-circle--primary';
          biClass = 'bi-question-circle';
        }
        iconWrap.className = `modal-icon-circle ${iconClass}`;
        iconWrap.innerHTML = `<i class="bi ${biClass}" aria-hidden="true"></i>`;
      }

      if (redirectInput) {
        redirectInput.value = tombol.getAttribute('data-redirect') || 'index';
      }
      if (statusInput) {
        statusInput.value = tombol.getAttribute('data-status-baru') || '';
      }
    });

    konfirmasiModal.addEventListener('shown.bs.modal', () => {
      const alasanInput = document.getElementById('konfirmasiAlasanInput');
      if (alasanInput && !alasanInput.disabled) {
        alasanInput.focus();
      }
    });

    const alasanInput = document.getElementById('konfirmasiAlasanInput');
    if (alasanInput) {
      alasanInput.addEventListener('input', () => {
        alasanInput.setCustomValidity('');
      });
    }
  }
});
