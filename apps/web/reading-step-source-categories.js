// Supporting interpretation stays in the chapter text; only signed or
// preview-supplied structural evidence belongs in the separate foldout.
export function readingStepSourceCategoriesV1(step) {
  return Object.freeze({
    structure: Object.freeze([...step.structure]),
    supporting: Object.freeze([...step.supporting]),
  });
}
