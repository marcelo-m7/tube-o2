# Sistema de Profundidade Visual (Elevation)

Este documento descreve o sistema de profundidade visual (elevation) do Tube O2, baseado em tokens CSS globais e utilitários Tailwind. O objetivo é padronizar sombras e hierarquia visual sem depender de estilos inline ou alterações nos componentes shadcn/ui.

## Tokens de Profundidade (CSS)

Os níveis de profundidade são definidos como variáveis CSS no arquivo `src/index.css` e são expostos para o Tailwind via `theme.extend.boxShadow`.

**Modo claro (light):**

```css
:root {
  --shadow-depth-1: var(--shadow-sm);
  --shadow-depth-2: var(--shadow-md);
  --shadow-depth-3: var(--shadow-lg);
}
```

**Modo escuro (dark):**

```css
.dark {
  --shadow-depth-1: 0 2px 6px hsl(0 0% 0% / 0.2);
  --shadow-depth-2: 0 6px 15px -2px hsl(0 0% 0% / 0.3);
  --shadow-depth-3: 0 8px 24px -3px hsl(0 0% 0% / 0.4);
}
```

Essas variáveis representam níveis de elevação crescentes: leve (depth-1), média (depth-2) e intensa (depth-3).

## Utilitários Tailwind

No `tailwind.config.ts`, os tokens são registrados como utilitários `shadow-depth-*`:

```ts
boxShadow: {
  'depth-1': 'var(--shadow-depth-1)',
  'depth-2': 'var(--shadow-depth-2)',
  'depth-3': 'var(--shadow-depth-3)'
}
```

Use esses utilitários diretamente quando precisar de um nível específico de sombra sem as classes de conveniência.

## Classes de Conveniência (Utilities)

As classes abaixo são definidas em `src/index.css` dentro de `@layer utilities` e devem ser preferidas no dia a dia:

### `.elevation-card`

Para cartões e contêineres principais. Aplica `depth-1` e sobe para `depth-2` ao interagir.

```tsx
<div className="elevation-card rounded-lg bg-card p-4">
  <PlaylistCard data={item} />
</div>
```

### `.elevation-hover`

Sem sombra inicial, aplica `depth-1` apenas no hover/focus. Útil para itens interativos sutis.

```tsx
<button className="elevation-hover rounded-md bg-secondary px-3 py-2">
  Ver detalhes
</button>
```

### `.elevation-dialog`

Sombra máxima para modais, popovers e dropdowns.

```tsx
<DialogContent className="elevation-dialog bg-card">
  ...
</DialogContent>
```

### `.elevation-fab`

Para botões flutuantes (FAB). Nível 2 por padrão, sobe para nível 3 no hover/focus.

```tsx
<button className="elevation-fab rounded-full bg-primary p-4 text-primary-foreground">
  +
</button>
```

## Recomendações de Acessibilidade

- **Foco visível:** Combine as classes de elevação com `focus:ring-*` quando o elemento for navegável por teclado.
- **Contraste em dark mode:** As sombras no modo escuro são mais opacas para manter visibilidade.
- **Hierarquia de camadas:** Para diálogos, mantenha `z-index` adequado caso o componente não trate disso automaticamente.

## Exemplo Visual (Antes/Depois)

- Cartões em repouso devem exibir `depth-1`.
- Em hover/focus, elevar para `depth-2`.
- Modais e popovers devem usar `depth-3`.

Se necessário, crie stories (Storybook) ou páginas de referência para validar os estados de hover/focus com designers e QA.

## Padrão editorial da homepage

Use `SectionHeader compact` em secções de descoberta, coleções, categorias e comunidade. O título usa `text-2xl md:text-3xl`, descrição com `text-muted-foreground` e ações com texto que pode quebrar linha. O modo padrão permanece disponível para páginas de destaque. Use `id` quando a secção precisar de `aria-labelledby`.

- Separação das secções: `border-b-2 border-border`; evite acumular bordas superiores e inferiores em secções adjacentes.
- Superfícies: `bg-background`, `bg-card` e `bg-secondary`, com os respetivos tokens de foreground.
- Preserve as cores semânticas de categoria e o amarelo da marca; não introduza novas cores globais por secção.
- Mantenha os controlos de carrossel fora das thumbnails, com navegação manual, pausa e respeito por movimento reduzido.
- Não mude o comportamento de autenticação, carregamento diferido ou consultas apenas para uniformizar a apresentação.

## Media cards — shared visual contract

`src/components/showcase/mediaCardStyles.ts` defines the common card surface, focus, title, thumbnail and body classes. VideoCard, PlaylistCard, TvPoster, film shelves and resume cards share this contract; cinema keeps its immersive dark palette and 2:3 programme posters, while videos and collections use 16:9 thumbnails. Keep metadata concise, meaningful and readable in both themes. Do not duplicate the title in decorative thumbnail alt text. Private collections expose their status to assistive technology. Preserve source-specific image fallback and navigation; never nest interactive controls inside links. Loading geometry reuses the same surface and body spacing. Motion is opt-in via motion-safe utilities.

## Shared interaction feedback

All shared Button variants use the same non-geometric pressed-state brightness, keeping existing colors, focus rings and disabled semantics. Artwork zoom runs only with hover, fine pointer and motion enabled. Shared skeletons pulse twice (four seconds total), then remain static; reduced-motion users see a static placeholder from the beginning. No new animation dependencies, changes to API requests, or persistent animation loops in these shared primitives. Feature-specific animations are outside this change.
