export const homeKeys = {
  all: ['home'] as const,
  discovery: () => [...homeKeys.all, 'discovery'] as const,
  exhibition: () => [...homeKeys.all, 'exhibition'] as const,
};
