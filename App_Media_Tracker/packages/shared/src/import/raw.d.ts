// Vite's `?raw` import: a fixture read as text, so keys like "__proto__" survive untouched.
declare module '*?raw' {
  const text: string;
  export default text;
}
