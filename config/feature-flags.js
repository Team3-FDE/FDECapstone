// Feature flags (design.md §10). Turning lead_analysis_v1 off hides the
// "Analyse lead" button and makes /leads/{id}/analysis return "not found".
window.PlayClay = window.PlayClay || {};
window.PlayClay.flags = Object.freeze({
  lead_analysis_v1: true,
});
