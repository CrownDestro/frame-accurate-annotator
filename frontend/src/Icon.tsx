const PATHS = {
  back: "M6 5v14M18 5l-9 7 9 7z",
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  forward: "M18 5v14M6 5l9 7-9 7z",
  pencil: "M4 20l1-4L16 5l3 3L8 19z",
  bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
};

// Decoration only: the button around an icon carries the name for screen readers.
export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
