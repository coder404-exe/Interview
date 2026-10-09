export function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center min-h-[50vh]">
      <h1 className="text-6xl font-bold text-foreground mb-4">404</h1>
      <h2 className="text-2xl font-semibold text-muted-foreground mb-8">Page Not Found</h2>
      <p className="text-muted-foreground mb-8 max-w-md">
        The page you are looking for doesn't exist or has been moved.
      </p>
      <a 
        href="/" 
        className="px-6 py-2 bg-primary text-primary-foreground rounded-md hover:opacity-90 transition-opacity font-medium"
      >
        Go Home
      </a>
    </div>
  );
}
