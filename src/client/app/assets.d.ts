/** Binary assets imported for their served URL (Bun's `file` loader). */
declare module "*.glb" {
  const url: string;
  export default url;
}
declare module "*.webp" {
  const url: string;
  export default url;
}
