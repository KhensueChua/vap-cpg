for (const [buttonId, fieldId] of [['passwordVisibility','password'], ['confirmVisibility','confirmPassword']]) {
 const button = document.getElementById(buttonId);
 const field = document.getElementById(fieldId);
 if (!button || !field) continue;
 button.addEventListener('click', () => {
  const visible = field.type === 'password';
  field.type = visible ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(visible));
  button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
 });
}
