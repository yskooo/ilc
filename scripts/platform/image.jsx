export default function Image({priority,unoptimized, ...props}) {
  return <img loading={priority?'eager':'lazy'} {...props} />;
}
