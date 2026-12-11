export default function Avatar({ user, size = 'md', className = '' }) {
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-xs rounded-md'
      : size === 'sm'
      ? 'w-7 h-7 text-xs rounded-lg'
      : size === 'lg'
      ? 'w-16 h-16 text-2xl rounded-2xl'
      : 'w-8 h-8 text-xs rounded-lg';

  const name = user?.displayName || 'U';

  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={name}
        className={`${sizeClass} object-cover shrink-0 shadow-sm bg-slate-200 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} text-white font-bold flex items-center justify-center shrink-0 shadow-sm ${className}`}
      style={{ backgroundColor: user?.color || '#4A154B' }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
