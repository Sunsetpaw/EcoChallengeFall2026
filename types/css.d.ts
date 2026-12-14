/**
 * @file types/css.d.ts
 * @description Ambient module declarations for CSS side-effect imports so
 *   TypeScript IDEs resolve "./globals.css" cleanly even before Next.js
 *   generates .gitignore'd next-env.d.ts (Issue #91 / #94).
 */
declare module "*.css";
