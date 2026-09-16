type OriginMarkProps = {
  className?: string;
};

export function OriginMark({ className }: OriginMarkProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M17 4H47L60 17V47L47 60H17L4 47V17L17 4Z" stroke="currentColor" strokeWidth="2" />
      <circle cx="32" cy="32" r="18" stroke="currentColor" strokeWidth="2" />
      <path d="M20 24H44M32 24V45" stroke="currentColor" strokeWidth="3" />
      <path d="M11 20V11H20M44 11H53V20M53 44V53H44M20 53H11V44" stroke="currentColor" />
    </svg>
  );
}
