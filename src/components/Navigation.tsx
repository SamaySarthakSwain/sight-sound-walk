import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Home, Map, HelpCircle, LogIn, LogOut, User as UserIcon, Bot, UtensilsCrossed, Car, Building2, Menu, X, Box, Users, Headphones, Sun, Palette, Trophy, Zap, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ThemeToggle from "./ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { useState } from "react";

const navItems = [
  { path: "/", label: "Home", icon: Home },
  { path: "/flash", label: "Flash", icon: Zap },
  { path: "/explore", label: "Explore", icon: Map },
  { path: "/food", label: "Food", icon: UtensilsCrossed },
  { path: "/cabs", label: "Cabs", icon: Car },
  { path: "/hotels", label: "Hotels", icon: Building2 },
  { path: "/assistant", label: "Assistant", icon: Bot },
  { path: "/ar", label: "AR", icon: Box },
  { path: "/crowd", label: "Crowd", icon: Users },
  { path: "/more", label: "More", icon: MoreHorizontal },
  { path: "/help", label: "Help", icon: HelpCircle },
];

const Navigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // All items except those requiring logic (currently showing all)
  const visibleNavItems = navItems;

  const handleLogout = () => {
    logout();
    toast.success("Logged out successfully");
    navigate("/");
  };

  const getInitials = () => {
    const name = user?.user_metadata?.full_name || user?.user_metadata?.name;
    if (name) {
      return name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return "U";
  };

  const NavLink = ({ item, onClick, compact = false }: { item: typeof navItems[0]; onClick?: () => void; compact?: boolean }) => {
    const Icon = item.icon;
    const isActive = item.path === "/"
      ? location.pathname === "/"
      : location.pathname.startsWith(item.path);
    return (
      <Button
        asChild
        variant={isActive ? "default" : "ghost"}
        size={compact ? "sm" : "default"}
        className={
          compact
            ? "gap-1.5 px-2.5 h-8 text-xs whitespace-nowrap shrink-0"
            : "gap-2 w-full justify-start"
        }
      >
        <Link to={item.path} onClick={onClick}>
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span>{item.label}</span>
        </Link>
      </Button>
    );
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-navbar">
      <div className="container mx-auto px-3 xl:px-4">
        <div className="flex items-center justify-between gap-2 h-14 md:h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group shrink-0 whitespace-nowrap">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-2xl bg-gradient-hero flex items-center justify-center shadow-lg shadow-primary/25 group-hover:scale-105 transition-transform duration-300 shrink-0">
              <Map className="w-5 h-5 text-white" />
            </div>
            <div className="whitespace-nowrap">
              <span className="text-base md:text-lg font-black text-foreground tracking-tight group-hover:text-primary transition-colors">
                Let&apos;s<span className="text-primary font-black"> Explore</span>
              </span>
              <span className="hidden sm:block text-[9px] font-mono tracking-widest uppercase text-muted-foreground -mt-1">
                Living Heritage AI
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            {visibleNavItems.map((item) => (
              <NavLink key={item.path} item={item} compact />
            ))}
            <div className="shrink-0 ml-1">
              <ThemeToggle />
            </div>
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full ml-2">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={user.user_metadata?.avatar_url} />
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {getInitials()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="flex items-center gap-2 p-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.user_metadata?.avatar_url} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                        {getInitials()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {user.user_metadata?.full_name || user.user_metadata?.name || "Explorer"}
                      </span>
                      <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {user.email || user.phone}
                      </span>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/profile")}>
                    <UserIcon className="w-4 h-4 mr-2" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="default" size="sm" className="gap-1.5 ml-1.5 shrink-0 whitespace-nowrap">
                <Link to="/auth">
                  <LogIn className="w-3.5 h-3.5" />
                  Login
                </Link>
              </Button>
            )}
          </div>

          {/* Mobile Navigation */}
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.user_metadata?.avatar_url} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                        {getInitials()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="flex items-center gap-2 p-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.user_metadata?.avatar_url} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                        {getInitials()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {user.user_metadata?.full_name || user.user_metadata?.name || "Explorer"}
                      </span>
                      <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {user.email || user.phone}
                      </span>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/profile")}>
                    <UserIcon className="w-4 h-4 mr-2" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="default" size="sm" className="gap-1.5">
                <Link to="/auth">
                  <LogIn className="w-4 h-4" />
                  <span className="hidden xs:inline">Login</span>
                </Link>
              </Button>
            )}

            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] sm:w-[320px]">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-hero flex items-center justify-center">
                      <Map className="w-4 h-4 text-white" />
                    </div>
                    Let&apos;s Explore
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-2 mt-6">
                  {visibleNavItems.map((item) => (
                    <SheetClose asChild key={item.path}>
                      <NavLink item={item} onClick={() => setMobileMenuOpen(false)} />
                    </SheetClose>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;