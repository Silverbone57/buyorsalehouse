// Sends a form to /api/lead and only shows the success message once it has really been saved.
export function wireLeadForm({ formId, successId, errorId, source, build }) {
  const form = document.getElementById(formId);
  const success = document.getElementById(successId);
  const error = document.getElementById(errorId);
  if (!form || !success || !error) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const label = button ? button.textContent : '';
    success.classList.add('hidden');
    error.classList.add('hidden');
    if (button) { button.disabled = true; button.textContent = 'Sending…'; }

    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ source, website: new FormData(form).get('website') || '', ...build(form) }),
      });
      if (!res.ok) throw new Error('save failed');
      success.classList.remove('hidden');
      form.reset();
    } catch {
      error.classList.remove('hidden');
    } finally {
      if (button) { button.disabled = false; button.textContent = label; }
    }
  });
}

export const selectedText = (form, name) => {
  const el = form.elements[name];
  return el && el.selectedOptions && el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : '';
};
