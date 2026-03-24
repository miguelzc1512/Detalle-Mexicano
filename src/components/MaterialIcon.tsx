type MaterialIconProps = {
  name: string;
  className?: string;
};

function MaterialIcon({ name, className = "" }: MaterialIconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={{ fontSize: 18, lineHeight: 1 }}
    >
      {name}
    </span>
  );
}
