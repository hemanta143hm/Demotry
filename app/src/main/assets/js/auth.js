// Compatibility re-export for pages referencing ../js/auth.js
// Delegates to / includes KIST Digital College Portal - Authentication Helper

if (typeof auth === 'undefined') {
  document.write('<script src="../scripts/auth.js"><\/script>');
}
