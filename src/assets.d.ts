/**
 * Images the app imports. Bun copies each into the build with a content hash
 * and the import gives its address, relative to the script that imports it.
 */
declare module '*.png' {
  const url: string;
  export default url;
}
