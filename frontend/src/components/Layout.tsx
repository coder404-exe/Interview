import { Link, Outlet } from '@tanstack/react-router';
import { BrainCircuit } from 'lucide-react';

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 max-w-screen-2xl items-center px-4 mx-auto">
          <Link to="/" className="flex items-center space-x-2 mr-6">
            <BrainCircuit className="h-6 w-6 text-primary" />
            <span className="font-bold text-lg hidden sm:inline-block">InterviewAI</span>
          </Link>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <Link to="/" className="transition-colors hover:text-foreground/80 text-foreground/60">
              Dashboard
            </Link>
            {/* Future links: Practice, Profile, etc. */}
          </nav>
        </div>
      </header>
      
      <main className="flex-1 container mx-auto px-4 py-6 max-w-screen-2xl">
        <Outlet />
      </main>
      
      <footer className="border-t border-border py-6 md:py-0">
        <div className="container mx-auto px-4 flex flex-col items-center justify-between gap-4 md:h-14 md:flex-row">
          <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
            InterviewAI © {new Date().getFullYear()}. Foundation Phase.
          </p>
        </div>
      </footer>
    </div>
  );
}
