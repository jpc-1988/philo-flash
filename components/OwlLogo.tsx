export function OwlLogo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Philo Flash">
      <path d="M12 22c0-8 8-14 20-14s20 6 20 14v18c0 10-9 16-20 16S12 50 12 40V22z" fill="#6B1E2E" />
      <circle cx="24" cy="29" r="8" fill="#F5F0E8" /><circle cx="40" cy="29" r="8" fill="#F5F0E8" />
      <circle cx="24" cy="29" r="3.5" fill="#2B2320" /><circle cx="40" cy="29" r="3.5" fill="#2B2320" />
      <path d="M32 33l-3 6h6l-3-6z" fill="#8B5E3C" />
      <path d="M20 46c4 3 8 4 12 4s8-1 12-4" stroke="#EDE6D6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
