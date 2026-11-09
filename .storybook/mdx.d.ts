declare module "*.mdx" {
  const content: (props: object) => unknown;
  export default content;
}
