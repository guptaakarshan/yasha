import { useEffect, useState, useMemo } from 'react';
import AllProductsPage, { ALL_PRODUCTS } from './components/AllProductsPage';
import WishlistPage from './components/WishlistPage';
import ProductDetailPage from './components/ProductDetailPage';
import AccountAuthModal from './components/AccountAuthModal';
import { useAuth } from './context/AuthContext';
import { subscribeNewsletter } from './services/api';

const PRODUCTS = [
  {
    id: 'garam-masala',
    name: 'Homemade Garam Masala — 100g',
    category: 'Spices',
    price: 240,
    rating: '5.0',
    reviews: 148,
    badge: 'Spices • Bestseller',
    badgeColor: 'bg-blush-peach',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuD4UvDZT78mlUU0Sol96B2aeT6210gJfT3Aet6g70cDVkr8KVMyZXfs81lh6Mb2SRQE1YGmU__tW-EH07VVH6Ja4StpDAEhehhHTE6gtGJej1rbOMdkvR8H7xYkjy9JKMtkH0S_0oz9go94Lg-O6dDUmfLFGLEecEnZ08UTCPvm90nIqXl65FCDqEeY281WbMLx_nOXU_nWJMMSeKBQGDAagt77oyKusYZSqW8ZyLXmt-lKymyFjJBB',
    desc: 'Slow roasted whole spices stone ground with zero preservatives or artificial dyes.',
  },
  {
    id: 'foxtail-millet',
    name: 'Native Foxtail Millet — 500g',
    category: 'Millets',
    price: 195,
    rating: '4.9',
    reviews: 112,
    badge: 'Millets • Native',
    badgeColor: 'bg-butter-yellow',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw',
    desc: '100% unpolished heirloom grains rich in natural fiber and micronutrients.',
  },
  {
    id: 'millet-flour',
    name: 'Stone-Chakki Multi-Millet Flour — 1kg',
    category: 'Flours',
    price: 280,
    rating: '5.0',
    reviews: 214,
    badge: 'Flours • Chakki Fresh',
    badgeColor: 'bg-pistachio-light',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz',
    desc: 'Slow stone-milled ragi, jowar, bajra & ancient wheat. No maida, zero bleach.',
  },
  {
    id: 'methi-mathri',
    name: 'Roasted Methi Mathri — 200g',
    category: 'Roasted Namkeen',
    price: 220,
    rating: '4.9',
    reviews: 173,
    badge: 'Roasted • 0% Frying',
    badgeColor: 'bg-dusty-rose',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM',
    desc: '100% slow baked, zero oil-bath frying, cooked with pure A2 ghee and cold-pressed oil.',
  },
];

export default function App() {
  const { user, isAuthenticated, verifyEmail } = useAuth();

  // Navigation & Dropdown states
  const [productsMenuOpen, setProductsMenuOpen] = useState(false);
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // View state: 'home' | 'all-products' | 'wishlist' | 'product-detail'
  const [currentView, setCurrentView] = useState('home');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const showAllProducts = currentView === 'all-products';

  // Global Wishlist / Favourites state (persisted to localStorage)
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('yasha_wishlist');
      return saved ? JSON.parse(saved) : ['garam-masala', 'turmeric-lakadong'];
    } catch (e) {
      return ['garam-masala', 'turmeric-lakadong'];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yasha_wishlist', JSON.stringify(wishlist));
    } catch (e) {}
  }, [wishlist]);

  // Handle email verification and reset token links from email
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const verifyToken = params.get('verify_token');
      const resetToken = params.get('reset_token');

      if (verifyToken) {
        verifyEmail(verifyToken)
          .then(() => {
            setToastMessage('Email verified successfully! Welcome to Yasha Naturals.');
            setTimeout(() => setToastMessage(''), 5000);
          })
          .catch((err) => {
            setToastMessage(err.message || 'Verification link expired or invalid.');
            setTimeout(() => setToastMessage(''), 5000);
          })
          .finally(() => {
            window.history.replaceState({}, document.title, window.location.pathname);
          });
      } else if (resetToken) {
        setResetPasswordToken(resetToken);
        setAccountOpen(true);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (e) {}
  }, [verifyEmail]);

  const toggleWishlist = (id) => {
    setWishlist((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      setToastMessage(exists ? 'Removed from favourites' : 'Added to your favourites! ❤️');
      setTimeout(() => setToastMessage(''), 3000);
      return next;
    });

    // Asynchronously sync with MongoDB

  };

  const handleViewAllProducts = (e) => {
    if (e) e.preventDefault();
    setProductsMenuOpen(false);
    setMobileMenuOpen(false);

    if (currentView === 'all-products') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentView('all-products');
      window.scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => {
        setIsTransitioning(false);
      }, 50);
    }, 220);
  };

  const handleBackToHome = (e) => {
    if (e) e.preventDefault();
    setProductsMenuOpen(false);
    setMobileMenuOpen(false);

    if (currentView === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentView('home');
      window.scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => {
        setIsTransitioning(false);
      }, 50);
    }, 220);
  };

  const handleViewWishlist = (e) => {
    if (e) e.preventDefault();
    setProductsMenuOpen(false);
    setMobileMenuOpen(false);

    if (currentView === 'wishlist') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentView('wishlist');
      window.scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => {
        setIsTransitioning(false);
      }, 50);
    }, 220);
  };

  const handleSelectProduct = (product) => {
    if (!product) return;
    setProductsMenuOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);

    // If it's a home-page item, find corresponding full object from ALL_PRODUCTS if available
    const fullProduct =
      ALL_PRODUCTS.find((p) => p.id === product.id) || product;

    setIsTransitioning(true);
    setTimeout(() => {
      setSelectedProduct(fullProduct);
      setCurrentView('product-detail');
      window.scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => {
        setIsTransitioning(false);
      }, 50);
    }, 220);
  };

  // Modals & Drawers
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [resetPasswordToken, setResetPasswordToken] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Cart state
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('yasha_cart') || '[]');
      return Array.isArray(saved) ? saved.filter((item) =>
        item && typeof item.id === 'string' && Number.isInteger(item.qty) &&
        item.qty > 0 && Number.isFinite(item.price) && item.price >= 0
      ) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yasha_cart', JSON.stringify(cart));
    } catch {
      // Shopping remains available when browser storage is unavailable.
    }
  }, [cart]);

  const totalCartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );

  const addToCart = (product) => {
    const addQty = product.qty || 1;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + addQty } : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          qty: addQty,
          image: product.image,
        },
      ];
    });
    setToastMessage(`Added "${product.name.split('—')[0].split('(')[0].trim()}" to cart!`);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const updateQuantity = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.qty + delta;
            return newQty > 0 ? { ...item, qty: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const filteredProducts = useMemo(() => {
    const source = ALL_PRODUCTS && ALL_PRODUCTS.length ? ALL_PRODUCTS : PRODUCTS;
    if (!searchQuery.trim()) return source.slice(0, 8);
    const q = searchQuery.toLowerCase();
    return source.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.desc && p.desc.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  // Smooth scroll handler
  const handleNavClick = (e, targetId) => {
    if (e) e.preventDefault();
    setMobileMenuOpen(false);
    setProductsMenuOpen(false);
    setContactMenuOpen(false);

    if (targetId === 'home') {
      handleBackToHome(e);
      return;
    }

    if (currentView !== 'home') {
      setIsTransitioning(true);
      setTimeout(() => {
        setCurrentView('home');
        window.scrollTo({ top: 0, behavior: 'instant' });
        setTimeout(() => {
          setIsTransitioning(false);
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 80);
      }, 220);
      return;
    }

    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if ('IntersectionObserver' in window) {
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              observer.unobserve(entry.target);
            }
          });
        },
        {
          rootMargin: '0px 0px -40px 0px',
          threshold: 0.12,
        }
      );

      document.querySelectorAll('.scroll-reveal').forEach((el) => {
        revealObserver.observe(el);
      });

      return () => revealObserver.disconnect();
    } else {
      document.querySelectorAll('.scroll-reveal').forEach((el) => {
        el.classList.add('is-revealed');
      });
    }
  }, []);

  return (
    <div id="home" className="bg-canvas-cream text-cocoa-ink font-body-md antialiased selection:bg-blush-peach selection:text-cocoa-ink min-h-screen relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-cocoa-ink text-canvas-cream px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-border-warm animate-bounce transition-all">
          <span className="material-symbols-outlined text-terracotta-accent text-[20px]">check_circle</span>
          <span className="text-[13px] font-medium">{toastMessage}</span>
          {toastMessage.includes('favourites') ? (
            <button onClick={handleViewWishlist} className="ml-2 text-butter-yellow underline text-[12px] font-semibold hover:text-white cursor-pointer">
              View Favourites
            </button>
          ) : (
            <button onClick={() => setCartOpen(true)} className="ml-2 text-butter-yellow underline text-[12px] font-semibold hover:text-white cursor-pointer">
              View Cart
            </button>
          )}
        </div>
      )}

      {/* 1. ANNOUNCEMENT BAR */}
      <aside className="w-full bg-butter-yellow/40 border-b border-border-warm py-2 px-4 text-center">
        <p className="font-headline-sm text-cocoa-ink text-[14px] leading-relaxed tracking-wide italic flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[16px] text-terracotta-accent">
            favorite
          </span>
          Homemade with love, inspired by generations of Indian cooking
        </p>
      </aside>

      {/* 2. NAVIGATION HEADER (Featuring the 4 exact categories) */}
      <header className="w-full sticky top-0 z-40 border-b border-border-warm bg-canvas-cream text-cocoa-ink shadow-sm">
        <div className="w-full max-w-[1500px] mx-auto px-6 md:px-12 h-24 flex items-center justify-between gap-6">
          {/* Mobile Hamburger Toggle (Visible on screens < lg) */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg text-cocoa-ink hover:text-terracotta-accent hover:bg-surface-cream-subtle transition-colors"
            aria-label="Toggle navigation menu"
          >
            <span className="material-symbols-outlined text-[26px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>

          {/* Left Navigation Links: Updated with exact categories & dropdowns */}
          <nav className="hidden lg:flex flex-1 items-center gap-4 lg:gap-6 font-body-md text-[13px] font-semibold tracking-wider text-cocoa-ink">
            <a
              className={`transition-colors duration-150 cursor-pointer py-2 ${
                currentView === 'home'
                  ? 'text-terracotta-accent font-bold'
                  : 'text-cocoa-ink hover:text-terracotta-accent'
              }`}
              href="#home"
              onClick={handleBackToHome}
            >
              HOME
            </a>
            <a
              className="hover:text-terracotta-accent transition-colors duration-150 cursor-pointer py-2"
              href="#about"
              onClick={(e) => handleNavClick(e, 'about')}
            >
              ABOUT
            </a>

            {/* ALL PRODUCTS Dropdown Menu */}
            <div
              className="relative inline-flex items-center cursor-pointer py-2"
              onMouseEnter={() => setProductsMenuOpen(true)}
              onMouseLeave={() => setProductsMenuOpen(false)}
            >
              <a
                className={`transition-colors duration-150 flex items-center gap-1 ${
                  currentView === 'all-products'
                    ? 'text-terracotta-accent font-bold'
                    : 'hover:text-terracotta-accent'
                }`}
                href="#all-products"
                onClick={handleViewAllProducts}
              >
                <span>ALL PRODUCTS</span>
                <span
                  className={`material-symbols-outlined text-[16px] text-cocoa-ink/70 group-hover:text-terracotta-accent transition-transform duration-200 ${productsMenuOpen ? 'rotate-180 text-terracotta-accent' : ''
                    }`}
                >
                  keyboard_arrow_down
                </span>
              </a>

              {/* Floating Dropdown */}
              <div
                className={`absolute top-full left-0 pt-2 w-72 z-50 transition-all duration-200 ${productsMenuOpen
                    ? 'opacity-100 visible translate-y-0'
                    : 'opacity-0 invisible -translate-y-2 pointer-events-none'
                  }`}
              >
                <div className="bg-canvas-cream border border-border-warm rounded-xl shadow-[0_12px_32px_-4px_rgba(93,67,54,0.14)] p-2.5">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cocoa-ink/60">
                    Product Categories
                  </div>
                  <a
                    href="#category-spices"
                    onClick={(e) => handleNavClick(e, 'category-spices')}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-cream-subtle hover:text-terracotta-accent transition-colors group/item"
                  >
                    <span className="w-8 h-8 rounded-lg bg-butter-yellow/50 border border-border-warm flex items-center justify-center shrink-0 text-cocoa-ink group-hover/item:text-terracotta-accent">
                      <span className="material-symbols-outlined text-[18px]">grain</span>
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-cocoa-ink group-hover/item:text-terracotta-accent">
                        Spices
                      </div>
                      <div className="text-[11px] text-cocoa-ink/60 font-normal">
                        Stone-ground turmeric & heirloom masalas
                      </div>
                    </div>
                  </a>

                  <a
                    href="#category-millets"
                    onClick={(e) => handleNavClick(e, 'category-millets')}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-cream-subtle hover:text-terracotta-accent transition-colors group/item"
                  >
                    <span className="w-8 h-8 rounded-lg bg-blush-peach/60 border border-border-warm flex items-center justify-center shrink-0 text-cocoa-ink group-hover/item:text-terracotta-accent">
                      <span className="material-symbols-outlined text-[18px]">spa</span>
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-cocoa-ink group-hover/item:text-terracotta-accent">
                        Millets
                      </div>
                      <div className="text-[11px] text-cocoa-ink/60 font-normal">
                        Unpolished foxtail, ragi & kodo
                      </div>
                    </div>
                  </a>

                  <a
                    href="#category-flours"
                    onClick={(e) => handleNavClick(e, 'category-flours')}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-cream-subtle hover:text-terracotta-accent transition-colors group/item"
                  >
                    <span className="w-8 h-8 rounded-lg bg-pistachio-light/70 border border-border-warm flex items-center justify-center shrink-0 text-cocoa-ink group-hover/item:text-terracotta-accent">
                      <span className="material-symbols-outlined text-[18px]">bakery_dining</span>
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-cocoa-ink group-hover/item:text-terracotta-accent">
                        Flours
                      </div>
                      <div className="text-[11px] text-cocoa-ink/60 font-normal">
                        Stone-chakki fresh multi-millet atta
                      </div>
                    </div>
                  </a>

                  <a
                    href="#category-roasted-namkeen"
                    onClick={(e) => handleNavClick(e, 'category-roasted-namkeen')}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-cream-subtle hover:text-terracotta-accent transition-colors group/item"
                  >
                    <span className="w-8 h-8 rounded-lg bg-dusty-rose/60 border border-border-warm flex items-center justify-center shrink-0 text-cocoa-ink group-hover/item:text-terracotta-accent">
                      <span className="material-symbols-outlined text-[18px]">local_fire_department</span>
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-cocoa-ink group-hover/item:text-terracotta-accent">
                        Roasted Namkeen
                      </div>
                      <div className="text-[11px] text-cocoa-ink/60 font-normal">
                        100% slow baked, zero oil frying
                      </div>
                    </div>
                  </a>

                  <div className="my-1.5 border-t border-border-warm"></div>
                  <a
                    href="#all-products"
                    onClick={handleViewAllProducts}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-cream-subtle hover:bg-blush-peach/40 text-[12px] font-semibold tracking-wide text-cocoa-ink transition-colors"
                  >
                    <span>View All Products</span>
                    <span className="material-symbols-outlined text-[16px]">east</span>
                  </a>
                </div>
              </div>
            </div>

            <a
              className="hover:text-terracotta-accent transition-colors duration-150 cursor-pointer py-2"
              href="#recipes"
              onClick={(e) => handleNavClick(e, 'recipes')}
            >
              RECIPES
            </a>

            {/* CONTACT US Dropdown Menu */}
            <div
              className="relative inline-flex items-center cursor-pointer py-2"
              onMouseEnter={() => setContactMenuOpen(true)}
              onMouseLeave={() => setContactMenuOpen(false)}
            >
              <a
                className="hover:text-terracotta-accent transition-colors duration-150 flex items-center gap-1"
                href="#contact"
                onClick={(e) => handleNavClick(e, 'contact')}
              >
                <span>CONTACT US</span>
                <span
                  className={`material-symbols-outlined text-[16px] text-cocoa-ink/70 group-hover:text-terracotta-accent transition-transform duration-200 ${contactMenuOpen ? 'rotate-180 text-terracotta-accent' : ''
                    }`}
                >
                  keyboard_arrow_down
                </span>
              </a>

              {/* Floating Contact Dropdown */}
              <div
                className={`absolute top-full left-0 pt-2 w-72 z-50 transition-all duration-200 ${contactMenuOpen
                    ? 'opacity-100 visible translate-y-0'
                    : 'opacity-0 invisible -translate-y-2 pointer-events-none'
                  }`}
              >
                <div className="bg-canvas-cream border border-border-warm rounded-xl shadow-[0_12px_32px_-4px_rgba(93,67,54,0.14)] p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-terracotta-accent mb-2">
                    Customer Care & Support
                  </div>
                  <a
                    href="mailto:care@yashanaturals.com"
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-cream-subtle text-cocoa-ink transition-colors text-[13px]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-terracotta-accent">
                      mail
                    </span>
                    <span>care@yashanaturals.com</span>
                  </a>
                  <a
                    href="tel:+919876543210"
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-cream-subtle text-cocoa-ink transition-colors text-[13px]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-terracotta-accent">
                      call
                    </span>
                    <span>+91 98765 43210</span>
                  </a>
                  <div className="my-1.5 border-t border-border-warm"></div>
                  <a
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-surface-cream-subtle text-[12px] font-semibold text-cocoa-ink transition-colors"
                  >
                    <span>Help, Shipping & FAQs</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_downward</span>
                  </a>
                </div>
              </div>
            </div>
          </nav>

          {/* Centered Brand Identity with exact emblem and typography */}
          <div className="flex-shrink-0 text-center px-4">
            <a
              className="flex items-center justify-center gap-3 select-none group cursor-pointer"
              href="#home"
              onClick={handleBackToHome}
              aria-label="Yasha Naturals Home"
            >
              <img
                alt="Yasha Naturals Emblem"
                className="h-[72px] md:h-[76px] w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBxA86yNhXdfXSXnKABTZOMohN8MSJ-g80ABuS2QXTwF62NQ-E38AaNd9yVIzrXeW6Nk4QAuEh8bEYoUR-85rpj6DoY_YsxcKwi7UuDIeCypdN8ugA8XbXmjvKxHQBT5gRNwOeuy5A83CLTpDl9xVUMNYtOg8Dw4Vef3m3LgwwkR-pNEPpwBtdNBT_YpuPGRZrdfPqjjMy3Q2nyHF9tl4fXHD3F_CvH8fqcJbHQIAlh5JWP1knbZitKcIC4C67PBy63qQ"
              />
              <div className="text-left flex flex-col justify-center">
                <span className="font-headline-xl text-[24px] md:text-[28px] text-cocoa-ink tracking-tight font-normal leading-none">
                  YASHA
                </span>
                <span className="font-label-sm text-[10px] md:text-[11px] uppercase tracking-[0.25em] text-cocoa-ink/70 font-semibold mt-0.5">
                  NATURALS
                </span>
              </div>
            </a>
          </div>

          {/* Right Side Actions & Harmonized Shop Pill Button */}
          <div className="flex-1 flex items-center justify-end gap-3 sm:gap-6">
            <button
              aria-label="Account"
              onClick={() => setAccountOpen(true)}
              className={`text-cocoa-ink hover:text-terracotta-accent transition-all p-1.5 rounded-full hover:bg-surface-cream-subtle flex items-center gap-1.5 ${
                isAuthenticated ? 'bg-blush-peach/60 px-3 py-1.5 text-terracotta-accent border border-terracotta-accent/30 shadow-xs' : ''
              }`}
              title={isAuthenticated ? `Signed in as ${user?.name || user?.email}` : 'Sign In / Account'}
            >
              <span className="material-symbols-outlined text-[22px]">person</span>
              {isAuthenticated && (
                <span className="text-[12px] font-semibold max-w-[90px] truncate hidden sm:inline">
                  {user?.name ? user.name.split(' ')[0] : 'Account'}
                </span>
              )}
            </button>
            <button
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
              className="text-cocoa-ink hover:text-terracotta-accent transition-colors p-1.5 rounded-full hover:bg-surface-cream-subtle cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">search</span>
            </button>
            {/* Heart / Favourites Button with live badge */}
            <button
              aria-label="Favourites"
              onClick={handleViewWishlist}
              className={`relative transition-colors p-1.5 rounded-full hover:bg-surface-cream-subtle cursor-pointer ${
                currentView === 'wishlist' ? 'text-terracotta-accent' : 'text-cocoa-ink hover:text-terracotta-accent'
              }`}
              title="View Favourites"
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: wishlist.length > 0 ? "'FILL' 1" : "'FILL' 0" }}
              >
                favorite
              </span>
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-terracotta-accent text-canvas-cream font-label-sm text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold shadow-xs">
                  {wishlist.length}
                </span>
              )}
            </button>
            <button
              aria-label="Cart"
              onClick={() => setCartOpen(true)}
              className="relative text-cocoa-ink hover:text-terracotta-accent transition-colors p-1.5 rounded-full hover:bg-surface-cream-subtle cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
              {totalCartCount > 0 && (
                <span className="absolute 0 top-0.5 right-0.5 bg-terracotta-accent text-canvas-cream font-label-sm text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {totalCartCount}
                </span>
              )}
            </button>
            <a
              className="rounded-full border-2 border-cocoa-ink bg-butter-yellow px-5 sm:px-6 py-1.5 font-headline-md text-[14px] sm:text-[15px] font-bold tracking-wider text-cocoa-ink transition-transform duration-150 hover:bg-terracotta-accent hover:text-canvas-cream cursor-pointer"
              href="#shop-all"
              onClick={(e) => handleNavClick(e, 'shop-all')}
            >
              SHOP
            </a>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border-warm bg-canvas-cream px-6 py-5 space-y-4 shadow-lg animate-fadeIn">
            <nav className="flex flex-col space-y-3 font-body-md text-[14px] font-semibold tracking-wider text-cocoa-ink">
              <a
                className={`transition-colors py-1 flex items-center justify-between cursor-pointer ${
                  currentView === 'home' ? 'text-terracotta-accent font-bold' : 'hover:text-terracotta-accent'
                }`}
                href="#home"
                onClick={handleBackToHome}
              >
                <span>HOME</span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </a>
              <a
                className={`transition-colors py-1 flex items-center justify-between cursor-pointer ${
                  currentView === 'wishlist' ? 'text-terracotta-accent font-bold' : 'hover:text-terracotta-accent'
                }`}
                href="#wishlist"
                onClick={handleViewWishlist}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[18px] text-terracotta-accent"
                    style={{ fontVariationSettings: wishlist.length > 0 ? "'FILL' 1" : "'FILL' 0" }}
                  >
                    favorite
                  </span>
                  <span>MY FAVOURITES ({wishlist.length})</span>
                </span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </a>
              <a
                className="hover:text-terracotta-accent transition-colors py-1 flex items-center justify-between"
                href="#about"
                onClick={(e) => handleNavClick(e, 'about')}
              >
                <span>ABOUT OUR STORY</span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </a>
              <div className="py-1">
                <div className="text-[11px] font-bold uppercase tracking-widest text-terracotta-accent mb-2">
                  All Products
                </div>
                <div className="grid grid-cols-2 gap-2 pl-2">
                  <a
                    href="#category-spices"
                    onClick={(e) => handleNavClick(e, 'category-spices')}
                    className="text-[13px] py-1 text-cocoa-ink/80 hover:text-terracotta-accent flex items-center gap-1.5"
                  >
                    <span>• Spices</span>
                  </a>
                  <a
                    href="#category-millets"
                    onClick={(e) => handleNavClick(e, 'category-millets')}
                    className="text-[13px] py-1 text-cocoa-ink/80 hover:text-terracotta-accent flex items-center gap-1.5"
                  >
                    <span>• Millets</span>
                  </a>
                  <a
                    href="#category-flours"
                    onClick={(e) => handleNavClick(e, 'category-flours')}
                    className="text-[13px] py-1 text-cocoa-ink/80 hover:text-terracotta-accent flex items-center gap-1.5"
                  >
                    <span>• Flours</span>
                  </a>
                  <a
                    href="#category-roasted-namkeen"
                    onClick={(e) => handleNavClick(e, 'category-roasted-namkeen')}
                    className="text-[13px] py-1 text-cocoa-ink/80 hover:text-terracotta-accent flex items-center gap-1.5"
                  >
                    <span>• Roasted Namkeen</span>
                  </a>
                </div>
              </div>
              <a
                className="hover:text-terracotta-accent transition-colors py-1 flex items-center justify-between"
                href="#recipes"
                onClick={(e) => handleNavClick(e, 'recipes')}
              >
                <span>RECIPES & TIPS</span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </a>
              <a
                className="hover:text-terracotta-accent transition-colors py-1 flex items-center justify-between"
                href="#contact"
                onClick={(e) => handleNavClick(e, 'contact')}
              >
                <span>CONTACT US & SUPPORT</span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </a>
            </nav>
          </div>
        )}
      </header>

      {/* SEARCH MODAL OVERLAY */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-center pt-20 px-4 animate-fadeIn">
          <div className="w-full max-w-xl bg-canvas-cream border border-border-warm rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setSearchOpen(false)}
              className="absolute top-5 right-5 text-cocoa-ink/60 hover:text-cocoa-ink p-1"
            >
              <span className="material-symbols-outlined text-[24px]">close</span>
            </button>
            <div className="flex items-center gap-3 border-b border-border-warm pb-3 mb-4">
              <span className="material-symbols-outlined text-[24px] text-terracotta-accent">search</span>
              <input
                autoFocus
                type="text"
                placeholder="Search spices, millets, flours, mathris..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-cocoa-ink placeholder-cocoa-ink/50 text-[16px] outline-none font-body-md"
              />
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSearchOpen(false);
                      handleSelectProduct(p);
                    }}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-surface-cream-subtle transition-colors cursor-pointer group"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-14 h-14 rounded-lg object-cover border border-border-warm"
                    />
                    <div className="flex-1">
                      <div className="text-[14px] font-semibold text-cocoa-ink group-hover:text-terracotta-accent">
                        {p.name}
                      </div>
                      <div className="text-[12px] text-cocoa-ink/70">{p.category}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-headline-sm text-[16px] text-cocoa-ink">₹{p.price}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-cocoa-ink/60 text-[14px]">
                  No products found for &quot;{searchQuery}&quot;. Try &quot;turmeric&quot;, &quot;millet&quot;, or &quot;mathri&quot;.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CART SLIDE-OVER DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end animate-fadeIn">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setCartOpen(false)}
          ></div>
          <div className="relative w-full max-w-md bg-canvas-cream h-full shadow-2xl z-10 flex flex-col border-l border-border-warm">
            {/* Drawer Header */}
            <div className="p-6 border-b border-border-warm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[24px] text-terracotta-accent">
                  shopping_bag
                </span>
                <h3 className="font-headline-sm text-[20px] font-semibold text-cocoa-ink">
                  Your Kitchen Cart ({totalCartCount})
                </h3>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="text-cocoa-ink/60 hover:text-cocoa-ink p-1 rounded-full hover:bg-surface-cream-subtle"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Free Shipping Banner */}
            <div className="bg-butter-yellow/40 px-6 py-2.5 text-[12px] text-cocoa-ink flex items-center justify-between border-b border-border-warm font-medium">
              <span>{cartSubtotal >= 499 ? '🎉 Free delivery unlocked!' : `Add ₹${499 - cartSubtotal} more for free delivery`}</span>
              <span className="text-terracotta-accent font-semibold">Standard Shipping</span>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <span className="material-symbols-outlined text-[48px] text-cocoa-ink/40">
                    remove_shopping_cart
                  </span>
                  <p className="font-headline-sm text-[18px] text-cocoa-ink">Your cart is empty</p>
                  <p className="text-[13px] text-cocoa-ink/60">
                    Explore our stone-ground spices, millets, and roasted snacks.
                  </p>
                  <button
                    onClick={() => {
                      setCartOpen(false);
                      handleNavClick(null, 'shop-all');
                    }}
                    className="mt-2 bg-terracotta-accent text-canvas-cream px-6 py-2.5 rounded-full text-[13px] font-medium hover:bg-secondary transition-colors"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-4 p-3.5 bg-surface-cream-subtle rounded-xl border border-border-warm items-center"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-16 h-16 rounded-lg object-cover border border-border-warm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold text-cocoa-ink truncate">
                        {item.name}
                      </div>
                      <div className="text-[13px] font-headline-sm text-terracotta-accent font-bold mt-0.5">
                        ₹{item.price}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          className="w-6 h-6 rounded border border-border-warm bg-canvas-cream flex items-center justify-center text-[12px] hover:border-cocoa-ink"
                        >
                          -
                        </button>
                        <span className="text-[12px] font-semibold px-1">{item.qty}</span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="w-6 h-6 rounded border border-border-warm bg-canvas-cream flex items-center justify-center text-[12px] hover:border-cocoa-ink"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-headline-sm text-[16px] text-cocoa-ink font-semibold">
                        ₹{item.price * item.qty}
                      </div>
                      <button
                        onClick={() => updateQuantity(item.id, -item.qty)}
                        className="text-[11px] text-cocoa-ink/50 hover:text-error mt-2 block"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Drawer Footer */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-border-warm bg-canvas-cream space-y-4">
                <div className="space-y-1.5 text-[13px]">
                  <div className="flex justify-between text-cocoa-ink/75">
                    <span>Subtotal</span>
                    <span>₹{cartSubtotal}</span>
                  </div>
                  <div className="flex justify-between text-cocoa-ink/75">
                    <span>Estimated Shipping</span>
                    <span className="text-terracotta-accent font-medium">
                      {cartSubtotal >= 499 ? 'FREE' : '₹50'}
                    </span>
                  </div>
                  <div className="border-t border-border-warm pt-2 flex justify-between font-headline-sm text-[18px] text-cocoa-ink font-bold">
                    <span>Total</span>
                    <span>₹{cartSubtotal >= 499 ? cartSubtotal : cartSubtotal + 50}</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    alert('Order checkout simulation completed! Thank you for choosing Yasha Naturals.');
                    setCartOpen(false);
                  }}
                  className="w-full bg-terracotta-accent hover:bg-secondary text-canvas-cream py-3.5 rounded-full font-label-md font-semibold tracking-wider text-[14px] transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>Proceed to Checkout</span>
                  <span className="material-symbols-outlined text-[18px]">lock</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECURE JWT ACCOUNT & AUTHENTICATION MODAL */}
      <AccountAuthModal
        isOpen={accountOpen}
        onClose={() => {
          setAccountOpen(false);
          setResetPasswordToken(null);
        }}
        resetToken={resetPasswordToken}
      />

      {/* Page Loading/Transition Progress Bar */}
      <div
        className={`fixed top-0 left-0 right-0 h-[3px] bg-terracotta-accent z-50 transition-all duration-300 pointer-events-none ${
          isTransitioning ? 'opacity-100 w-full' : 'opacity-0 w-0'
        }`}
      />

      {/* ── MAIN CONTENT WITH SMOOTH PAGE TRANSITION ── */}
      <main
        className={`transition-all duration-300 ease-out transform ${
          isTransitioning
            ? 'opacity-0 translate-y-3 scale-[0.995] pointer-events-none'
            : 'opacity-100 translate-y-0 scale-100'
        }`}
      >
        {currentView === 'product-detail' && (
          <ProductDetailPage
            product={selectedProduct}
            onBackToHome={handleBackToHome}
            onBackToCatalog={handleViewAllProducts}
            onSelectProduct={handleSelectProduct}
            wishlist={wishlist}
            isWishlisted={selectedProduct ? wishlist.includes(selectedProduct.id) : false}
            onToggleWishlist={toggleWishlist}
            addToCart={addToCart}
          />
        )}
        {currentView === 'all-products' && (
          <AllProductsPage
            onBack={handleBackToHome}
            addToCart={addToCart}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onSelectProduct={handleSelectProduct}
          />
        )}
        {currentView === 'wishlist' && (
          <WishlistPage
            wishlistIds={wishlist}
            onToggleWishlist={toggleWishlist}
            addToCart={addToCart}
            onBackToHome={handleBackToHome}
            onExploreProducts={handleViewAllProducts}
            onSelectProduct={handleSelectProduct}
          />
        )}
        {currentView === 'home' && (
          <>
      {/* 3. HERO SECTION — EDITORIAL TWO-COLUMN WITH IMAGE MARQUEE */}
      <section className="w-full relative overflow-hidden bg-gradient-to-b from-blush-peach/25 via-canvas-cream to-canvas-cream border-b border-border-warm">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 py-10 lg:py-14 min-h-[580px] lg:min-h-[640px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Side: Static Brand Introduction (lg:col-span-5) */}
          <div className="lg:col-span-5 flex flex-col justify-center z-10 space-y-6">
            {/* Pill tag */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-pistachio-light/80 border border-border-warm w-fit">
              <span className="material-symbols-outlined text-cocoa-ink text-[15px]">eco</span>
              <span className="font-label-sm text-cocoa-ink uppercase tracking-widest text-[11px] font-semibold">
                Bilkul Ghar Jaisa
              </span>
            </div>
            {/* Brand Subtitle / Micro Header */}
            <div className="flex items-center gap-2 text-cocoa-ink/80">
              <span className="font-headline-sm text-xl italic font-normal">Yasha</span>
              <span className="font-label-sm tracking-[0.25em] text-xs font-bold uppercase text-terracotta-accent">
                NATURALS
              </span>
            </div>
            {/* Editorial Headline */}
            <h1 className="text-4xl lg:text-5xl font-serif text-[#5D4336] leading-[1.15] tracking-tight mb-2">
              A Little Bit of Home in Every Bite.
            </h1>
            {/* Supporting description */}
            <p className="text-base lg:text-lg text-[#795B49] leading-relaxed max-w-lg">
              Traditional masalas, wholesome millets, freshly milled flours, and zero-fry roasted namkeen
              made with generational love and pure, unadulterated heritage ingredients.
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blush-peach/40 border border-terracotta-accent/40 w-fit mt-1 mb-2 shadow-sm">
              <span className="material-symbols-outlined text-terracotta-accent text-[17px]">spa</span>
              <span className="text-sm md:text-base font-medium text-cocoa-ink italic tracking-wide">
                From tadka to teatime. We&apos;ve got you covered.
              </span>
            </div>
            {/* CTA buttons (static, horizontal) */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                className="bg-[#D99178] hover:bg-[#c87e65] text-white px-7 py-3.5 rounded-full font-medium transition-all shadow-sm flex items-center gap-2 text-sm tracking-wide cursor-pointer"
                href="#shop-all"
                onClick={(e) => handleNavClick(e, 'shop-all')}
              >
                <span>Shop Our Collection</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </a>
              <a
                className="border border-[#5D4336]/30 hover:border-[#5D4336] text-[#5D4336] px-6 py-3.5 rounded-full font-medium transition-all text-sm tracking-wide bg-canvas-cream/60 cursor-pointer"
                href="#about"
                onClick={(e) => handleNavClick(e, 'about')}
              >
                Our Story
              </a>
            </div>
          </div>

          {/* Right Side: Dynamic Two-Row Moving Image Marquee (lg:col-span-7) */}
          <div className="lg:col-span-7 relative w-full overflow-hidden py-3">
            {/* Seamless Edge Gradient Fades blending into warm cream background #FFF9F0 */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-6 lg:w-8 bg-gradient-to-r from-canvas-cream to-transparent z-20"></div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-6 lg:w-8 bg-gradient-to-l from-canvas-cream to-transparent z-20"></div>
            <div className="space-y-4 py-1">
              {/* Row 1: Raw Spices & Ingredients (Moving Right to Left at 30s) */}
              <div className="marquee-row relative w-full overflow-hidden select-none">
                <div className="marquee-track animate-marquee-left flex items-center gap-4">
                  {/* Set A */}
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Whole coriander, cumin, turmeric, and Indian heritage spices"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Lakadong golden turmeric powder and fresh roots"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBfAIcFn9R926sDPqD-LV2w91b1pnyWVgG9Kduzp2vHf0Xlnx_bBu3g6XrUMlxdy5kWpFt-2ZP3wjJqJ4Sg9E7n9UM05sjCmVfkOTrTvuq5qkipjVL-OMU-Z8g2_TIQREhpG9JZ2wxWV8hj8vzmdzuz1Z24xiNF1TS7KKheUctvSvw4vuatFFDEsNGpgARX1VMj8JGEY3MrLWOuyAoQPudzCAnAI3Rqbw4qg4hYgyToCdR3SL5rr-aA"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Whole fiery red Byadgi chillies and ruby chilli powder"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBW9iNVh60iu5qxJw4wr0ofZzgr8lxz7R1l-A_kiJANvx_8SsGN4TPwMWcpzBy3t1EEhV_acwZEdMg9_8ybjhXhkvo54N-K4SLqziaYWKtK2CxTvY6MggA0qK0Py4t1U7tE5Fnn1Fn5frA7DGTGO2eTWSBy-UGcv8a8to61AYd4rClVRB79udTN8CvD7Mun2zz6LqgbbKTfq5dLYuR8qw8teBSMbbjMMYHqeH00-5CV4uFoPiCw5E4l"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Fragrant green cardamom, cinnamon quills and cloves"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBxLAOTTjmhBa06d1BqsxPYyogAwbDhkrY55mVnQwyHNiwYkPB0DR6iq1JGI1UF95SnGXSXXbjX054ez3U31iXWti8SBhGQ5trpOGGiphVPBCOWsi2LncOpqa3YC5pFz_iOKIP6wjD2gg5X8Jans7DVmNIprLoSa-15op5JMH6GUmf1Cj77x7gkfpcA3nLCkyvYbH3bj61olXszQVcTb8Q5RU6lOJgL7mqQh29hTeFiSgpYP4CLuxab"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Organic foxtail millets and grains in pottery"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Traditional stone grinding silbatta in action"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAwGVZkQqh6a76cJpbBl8kwy0SGnfcQuUID7iHmI33xoBdWEcBlgK_vOARq_2BRqYAnj-RaCSW5N5j1brxD4G_h_yoIX7xRzuF625GMk2yR0hyKdgAreAqnJ4Kl8HLXyFdoqVi5QNpQ8T2kA73M_9eD5tqnVTHSJpzf3kbB_93Tdg4n_MJp5D-_TjRglPo-CBpQHHpUzgHrzWboUfy7ukZfc5aubxhiHNXnrxGbmzyfvupuYK1tr-HR"
                    />
                  </div>
                  {/* Set B (Duplicate for seamless loop) */}
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Whole coriander, cumin, turmeric, and Indian heritage spices"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Lakadong golden turmeric powder and fresh roots"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBfAIcFn9R926sDPqD-LV2w91b1pnyWVgG9Kduzp2vHf0Xlnx_bBu3g6XrUMlxdy5kWpFt-2ZP3wjJqJ4Sg9E7n9UM05sjCmVfkOTrTvuq5qkipjVL-OMU-Z8g2_TIQREhpG9JZ2wxWV8hj8vzmdzuz1Z24xiNF1TS7KKheUctvSvw4vuatFFDEsNGpgARX1VMj8JGEY3MrLWOuyAoQPudzCAnAI3Rqbw4qg4hYgyToCdR3SL5rr-aA"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Whole fiery red Byadgi chillies and ruby chilli powder"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBW9iNVh60iu5qxJw4wr0ofZzgr8lxz7R1l-A_kiJANvx_8SsGN4TPwMWcpzBy3t1EEhV_acwZEdMg9_8ybjhXhkvo54N-K4SLqziaYWKtK2CxTvY6MggA0qK0Py4t1U7tE5Fnn1Fn5frA7DGTGO2eTWSBy-UGcv8a8to61AYd4rClVRB79udTN8CvD7Mun2zz6LqgbbKTfq5dLYuR8qw8teBSMbbjMMYHqeH00-5CV4uFoPiCw5E4l"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Fragrant green cardamom, cinnamon quills and cloves"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBxLAOTTjmhBa06d1BqsxPYyogAwbDhkrY55mVnQwyHNiwYkPB0DR6iq1JGI1UF95SnGXSXXbjX054ez3U31iXWti8SBhGQ5trpOGGiphVPBCOWsi2LncOpqa3YC5pFz_iOKIP6wjD2gg5X8Jans7DVmNIprLoSa-15op5JMH6GUmf1Cj77x7gkfpcA3nLCkyvYbH3bj61olXszQVcTb8Q5RU6lOJgL7mqQh29hTeFiSgpYP4CLuxab"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Organic foxtail millets and grains in pottery"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Traditional stone grinding silbatta in action"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAwGVZkQqh6a76cJpbBl8kwy0SGnfcQuUID7iHmI33xoBdWEcBlgK_vOARq_2BRqYAnj-RaCSW5N5j1brxD4G_h_yoIX7xRzuF625GMk2yR0hyKdgAreAqnJ4Kl8HLXyFdoqVi5QNpQ8T2kA73M_9eD5tqnVTHSJpzf3kbB_93Tdg4n_MJp5D-_TjRglPo-CBpQHHpUzgHrzWboUfy7ukZfc5aubxhiHNXnrxGbmzyfvupuYK1tr-HR"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Finished Homemade Delicacies (Moving Left to Right at 35s) */}
              <div className="marquee-row relative w-full overflow-hidden select-none">
                <div className="marquee-track animate-marquee-right flex items-center gap-4">
                  {/* Set A */}
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Artisanal Bilona Desi Cow Ghee in glass jar"
                      className="w-full h-full object-cover object-right interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAy8MXcadod4MTRb_rRKS3Dse1-2Pi50Bfl9zAQKCPznIDoYrVVo4qqXCqs-EkPGvb_C8LLm9Z7msIPGiSsf8ZXRN17uXYtvM8N_kE62ea_41I37utgUf1Ssh9JO-TCY0SmOcJnD5Ioj1u8PHzGr3NSnJD9q5qERiLrcBNf2a_0d1k_QLXnwt3PHUnWnU00AvrGgfOFglJrbDvIQCveAmX21PrPp3HN2k4z77OolkDzSko9swyjfB2VITUsd9dBE-4W_g"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Slow-roasted spiced makhana and healthy tea crunch"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Freshly pounded Garam Masala in glass jar"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuD4UvDZT78mlUU0Sol96B2aeT6210gJfT3Aet6g70cDVkr8KVMyZXfs81lh6Mb2SRQE1YGmU__tW-EH07VVH6Ja4StpDAEhehhHTE6gtGJej1rbOMdkvR8H7xYkjy9JKMtkH0S_0oz9go94Lg-O6dDUmfLFGLEecEnZ08UTCPvm90nIqXl65FCDqEeY281WbMLx_nOXU_nWJMMSeKBQGDAagt77oyKusYZSqW8ZyLXmt-lKymyFjJBB"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Traditional stone-ground fresh atta and multi-millet flour"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Curated handcrafted gift hamper box with botanical ribbon"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDjN1IfDa4dbdMsSyf_VBKqdvoFjf2dT0xtBSVUGDgr1NbM9JPgO8kTzgXQbk9E2JA4WwNjLizNJsQpY-DWJb5ALxXzB5rkECoujkkCX0EgKLwPf8t5U6ogmKEi1__8_SGvs_GvL9wwspgGmTL1umhr0ypu1EKHcUHxvnLu-xFe--1PmBlpBcB3nzEGpWyU2AhAHR8kLgYU1QDKlEylmyEws-4uPM7Am6bqY_EzglU7sQSG2S6gyN4a"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Crisp artisanal roasted mathris and traditional namkeen"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM"
                    />
                  </div>
                  {/* Set B (Duplicate for seamless loop) */}
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Artisanal Bilona Desi Cow Ghee in glass jar"
                      className="w-full h-full object-cover object-right interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAy8MXcadod4MTRb_rRKS3Dse1-2Pi50Bfl9zAQKCPznIDoYrVVo4qqXCqs-EkPGvb_C8LLm9Z7msIPGiSsf8ZXRN17uXYtvM8N_kE62ea_41I37utgUf1Ssh9JO-TCY0SmOcJnD5Ioj1u8PHzGr3NSnJD9q5qERiLrcBNf2a_0d1k_QLXnwt3PHUnWnU00AvrGgfOFglJrbDvIQCveAmX21PrPp3HN2k4z77OolkDzSko9swyjfB2VITUsd9dBE-4W_g"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Slow-roasted spiced makhana and healthy tea crunch"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Freshly pounded Garam Masala in glass jar"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuD4UvDZT78mlUU0Sol96B2aeT6210gJfT3Aet6g70cDVkr8KVMyZXfs81lh6Mb2SRQE1YGmU__tW-EH07VVH6Ja4StpDAEhehhHTE6gtGJej1rbOMdkvR8H7xYkjy9JKMtkH0S_0oz9go94Lg-O6dDUmfLFGLEecEnZ08UTCPvm90nIqXl65FCDqEeY281WbMLx_nOXU_nWJMMSeKBQGDAagt77oyKusYZSqW8ZyLXmt-lKymyFjJBB"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Traditional stone-ground fresh atta and multi-millet flour"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Curated handcrafted gift hamper box with botanical ribbon"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDjN1IfDa4dbdMsSyf_VBKqdvoFjf2dT0xtBSVUGDgr1NbM9JPgO8kTzgXQbk9E2JA4WwNjLizNJsQpY-DWJb5ALxXzB5rkECoujkkCX0EgKLwPf8t5U6ogmKEi1__8_SGvs_GvL9wwspgGmTL1umhr0ypu1EKHcUHxvnLu-xFe--1PmBlpBcB3nzEGpWyU2AhAHR8kLgYU1QDKlEylmyEws-4uPM7Am6bqY_EzglU7sQSG2S6gyN4a"
                    />
                  </div>
                  <div className="w-56 lg:w-64 h-[178px] rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-[#5D4336]/10 bg-surface-cream-subtle group cursor-pointer picture-card">
                    <img
                      alt="Crisp artisanal roasted mathris and traditional namkeen"
                      className="w-full h-full object-cover interactive-img"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CONTINUOUS BRAND PROMISE TICKER STRIP BELOW HERO */}
        <div className="border-y border-border-warm bg-canvas-cream/95 py-3.5 relative overflow-hidden select-none">
          {/* Soft Edge Gradient Fades blending into warm cream canvas */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-8 lg:w-16 bg-gradient-to-r from-canvas-cream to-transparent z-20"></div>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 lg:w-16 bg-gradient-to-l from-canvas-cream to-transparent z-20"></div>
          <div className="ticker-row relative w-full overflow-hidden">
            <div className="ticker-track animate-ticker-slide flex items-center">
              {/* Sequence Set A */}
              <div className="flex items-center gap-10 lg:gap-14 pr-10 lg:pr-14 text-cocoa-ink">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    local_fire_department
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    100% Roasted
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    water_drop
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Palm Oil
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    volunteer_activism
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    Handmade with Care
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    eco
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Artificial Flavours
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    verified_user
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Added Preservatives
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
              </div>
              {/* Sequence Set B (Duplicate for seamless continuous loop) */}
              <div className="flex items-center gap-10 lg:gap-14 pr-10 lg:pr-14 text-cocoa-ink">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    local_fire_department
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    100% Roasted
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    water_drop
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Palm Oil
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    volunteer_activism
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    Handmade with Care
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    eco
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Artificial Flavours
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-terracotta-accent text-[20px]">
                    verified_user
                  </span>
                  <span className="font-body-sm font-semibold tracking-wide whitespace-nowrap">
                    No Added Preservatives
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-border-warm shrink-0"></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SHOP BY CATEGORY — CLEAN 4-COLUMN EXPLORER */}
      <section className="w-full py-space-xl border-b border-border-warm bg-canvas-cream scroll-mt-24" id="all-categories">
        <div className="max-w-[1320px] mx-auto px-margin space-y-10">
          {/* Section Header with reveal */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 scroll-reveal is-revealed">
            <div>
              <span className="font-label-sm uppercase tracking-widest text-terracotta-accent">
                Explore our catalogue
              </span>
              <h2 className="font-headline-xl text-headline-xl text-cocoa-ink mt-1 font-normal">
                <p data-pm-slice="1 1 []">A Little Goodness for Every Kitchen</p>
              </h2>
              <p className="font-body-md text-cocoa-ink/75 mt-1"></p>
              <p data-pm-slice="1 1 []">
                From everyday masalas to wholesome grains, find something special for your kitchen
              </p>
              <p></p>
            </div>
            <a
              className="inline-flex items-center gap-1.5 text-cocoa-ink font-label-md hover:text-terracotta-accent transition-colors pb-1 border-b border-cocoa-ink cursor-pointer"
              href="#all-products"
              onClick={handleViewAllProducts}
            >
              <span>View All Products</span>
              <span className="material-symbols-outlined text-[16px]">arrow_outward</span>
            </a>
          </div>

          {/* Clean 4-Column Category Bento Cards with hover effects & staggered scroll reveal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Category 1: Spices */}
            <div
              className="group bg-surface-cream-subtle border border-border-warm rounded-xl p-5 flex flex-col justify-between hover:border-cocoa-ink hover:shadow-[0_14px_30px_rgba(93,67,54,0.1)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed scroll-mt-28"
              id="category-spices"
              style={{ transitionDelay: '0ms' }}
            >
              <div>
                <div className="relative overflow-hidden rounded-lg aspect-square bg-butter-yellow/30 mb-4 border border-border-warm">
                  <img
                    alt="Stone-ground turmeric, cumin, coriander and whole Byadgi chillies"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#5D4336]/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute bottom-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transform translate-y-1 group-hover:translate-y-0 transition-all duration-300">
                    View
                  </span>
                </div>
                <span className="font-label-sm text-cocoa-ink/60 uppercase">Category 01</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink group-hover:text-terracotta-accent transition-colors mt-0.5">
                  Spices
                </h3>
                <p className="font-body-sm text-cocoa-ink/70 mt-1.5 leading-relaxed">
                  Stone-ground turmeric, whole Byadgi chillies, fragrant cumin, coriander, and heirloom masalas.
                </p>
              </div>
              <a
                className="mt-4 pt-3 border-t border-border-warm/60 inline-flex items-center justify-between font-label-sm text-cocoa-ink group-hover:text-terracotta-accent cursor-pointer"
                href="#shop-all"
                onClick={(e) => handleNavClick(e, 'shop-all')}
              >
                <span className="font-semibold uppercase tracking-wider text-[11px]">Explore Spices</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">
                  east
                </span>
              </a>
            </div>

            {/* Category 2: Millets */}
            <div
              className="group bg-blush-peach/30 border border-border-warm rounded-xl p-5 flex flex-col justify-between hover:border-cocoa-ink hover:shadow-[0_14px_30px_rgba(93,67,54,0.1)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed scroll-mt-28"
              id="category-millets"
              style={{ transitionDelay: '100ms' }}
            >
              <div>
                <div className="relative overflow-hidden rounded-lg aspect-square bg-blush-peach mb-4 border border-border-warm">
                  <img
                    alt="Native organic millets including foxtail, ragi, and kodo millets in clay bowls"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTf2irEok9-hCXx8rV_gO7ez-NSVcSBOexoJd3mnlJUGrghfe4EFJMDSHYUbOyC4qQdZYGgjyNT1fHlaBCXcC7t6B6kmOWMuFPlKMilaOrWiaFk2FVSJSBSoyHA2IU1kgdL_J5KQ-AR8uiOryVL-Uz5tuP1re7gtpuUm6AU63YxnZ1LHhPS1FHW1W7kFNrqgyzoqS0ge7Bj9naxNxrE7rSs3hil_CxP_dmBMivm-XNObIMIQ4LMGqP-c737Yd7zws5Aw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#5D4336]/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute bottom-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transform translate-y-1 group-hover:translate-y-0 transition-all duration-300">
                    View
                  </span>
                </div>
                <span className="font-label-sm text-cocoa-ink/60 uppercase">Category 02</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink group-hover:text-terracotta-accent transition-colors mt-0.5">
                  Millets
                </h3>
                <p className="font-body-sm text-cocoa-ink/70 mt-1.5 leading-relaxed">
                  Unpolished foxtail, ragi, and kodo millets rich in native fiber, gut-health, and ancient nutrition.
                </p>
              </div>
              <a
                className="mt-4 pt-3 border-t border-border-warm/60 inline-flex items-center justify-between font-label-sm text-cocoa-ink group-hover:text-terracotta-accent cursor-pointer"
                href="#shop-all"
                onClick={(e) => handleNavClick(e, 'shop-all')}
              >
                <span className="font-semibold uppercase tracking-wider text-[11px]">Explore Millets</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">
                  east
                </span>
              </a>
            </div>

            {/* Category 3: Flours */}
            <div
              className="group bg-pistachio-light/35 border border-border-warm rounded-xl p-5 flex flex-col justify-between hover:border-cocoa-ink hover:shadow-[0_14px_30px_rgba(93,67,54,0.1)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed scroll-mt-28"
              id="category-flours"
              style={{ transitionDelay: '200ms' }}
            >
              <div>
                <div className="relative overflow-hidden rounded-lg aspect-square bg-pistachio-light mb-4 border border-border-warm">
                  <img
                    alt="Freshly milled stone chakki atta and multi-millet specialty flours"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCFYOaom3q803eStNq1mIssez4o3WdRixKopmCkQ6AK5Atjcwp50583e9xGb730v0jkKmHZgnAJdjAVY2aDqdWTyQibArRpL0uc8Z58Q7acOwcKtqM3goai2Q6DyMsBMvUsYmj8dlf43xLliKO7jUlU-Rtuuu4A-EjKlOHwLyhNxhQwQ9Ndh3F2tSRBuVHm4k91jE0jDavPVv1Rc-MMFgS50bG-UwqV58ZfjOcMZoaYU9lPDdtySbnz"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#5D4336]/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute bottom-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transform translate-y-1 group-hover:translate-y-0 transition-all duration-300">
                    View
                  </span>
                </div>
                <span className="font-label-sm text-cocoa-ink/60 uppercase">Category 03</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink group-hover:text-terracotta-accent transition-colors mt-0.5">
                  Flours
                </h3>
                <p className="font-body-sm text-cocoa-ink/70 mt-1.5 leading-relaxed">
                  Stone-chakki fresh flours, multi-millet atta, and traditional grain flours milled slowly without heat buildup.
                </p>
              </div>
              <a
                className="mt-4 pt-3 border-t border-border-warm/60 inline-flex items-center justify-between font-label-sm text-cocoa-ink group-hover:text-terracotta-accent cursor-pointer"
                href="#shop-all"
                onClick={(e) => handleNavClick(e, 'shop-all')}
              >
                <span className="font-semibold uppercase tracking-wider text-[11px]">Explore Flours</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">
                  east
                </span>
              </a>
            </div>

            {/* Category 4: Roasted Namkeen */}
            <div
              className="group bg-dusty-rose/30 border border-border-warm rounded-xl p-5 flex flex-col justify-between hover:border-cocoa-ink hover:shadow-[0_14px_30px_rgba(93,67,54,0.1)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed scroll-mt-28"
              id="category-roasted-namkeen"
              style={{ transitionDelay: '300ms' }}
            >
              <div>
                <div className="relative overflow-hidden rounded-lg aspect-square bg-dusty-rose/40 mb-4 border border-border-warm">
                  <img
                    alt="Crispy slow-roasted mathris, spiced lotus makhana and healthy tea snacks"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuA6ygSpGlo17O_ySgJPiOh3uHtg7c3x7FQ70gffof708q9PkBkVpfTjYaqHylW3LcTS7QdmgG3jkbuelxivaf8l3m08dkQzghVK1kjcmj27EiWuviiarm5QUmTayWs6IqK-KOi-ZPrgHFpOKS6IamOj36kULxQYTpwPslegvTrvphmFvYUn7au4yOqIzCFInfuRorY_DbX_bz6wOA72mU5npCgrlCvIT1UhzllpfRqfiJ6_UHgY34LM"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#5D4336]/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute bottom-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transform translate-y-1 group-hover:translate-y-0 transition-all duration-300">
                    View
                  </span>
                </div>
                <span className="font-label-sm text-cocoa-ink/60 uppercase">Category 04</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink group-hover:text-terracotta-accent transition-colors mt-0.5">
                  Roasted Namkeen
                </h3>
                <p className="font-body-sm text-cocoa-ink/70 mt-1.5 leading-relaxed">
                  100% slow-roasted crisp mathris, spiced makhana, and tea-time crunch with zero frying and zero palm oil.
                </p>
              </div>
              <a
                className="mt-4 pt-3 border-t border-border-warm/60 inline-flex items-center justify-between font-label-sm text-cocoa-ink group-hover:text-terracotta-accent cursor-pointer"
                href="#shop-all"
                onClick={(e) => handleNavClick(e, 'shop-all')}
              >
                <span className="font-semibold uppercase tracking-wider text-[11px]">Explore Roasted Namkeen</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">
                  east
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. OUR HOMEMADE FAVOURITES (PRODUCT GRID ACROSS THE 4 CATEGORIES) */}
      <section className="w-full py-space-xl bg-surface-cream-subtle/50 border-b border-border-warm scroll-mt-24" id="shop-all">
        <div className="max-w-[1320px] mx-auto px-margin space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2 scroll-reveal is-revealed">
            <h2 className="font-headline-xl text-headline-xl text-cocoa-ink font-normal">
              OUR BEST SELLERS
            </h2>
            <p className="font-body-md text-cocoa-ink/75">
              <span style={{ color: 'rgba(93, 67, 54, 0.75)' }}>
                Discover the favourites our kitchen is proud to share.
              </span>
            </p>
          </div>

          {/* 4-Column Product Grid with Picture Hover Enhancements & Staggered Reveal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PRODUCTS.map((product, idx) => (
              <div
                key={product.id}
                id={`product-${product.id}`}
                onClick={() => handleSelectProduct(product)}
                className="bg-canvas-cream border border-border-warm rounded-xl p-4 flex flex-col justify-between group hover:border-cocoa-ink hover:shadow-[0_16px_32px_rgba(93,67,54,0.12)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed"
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                <div>
                  <div className="relative overflow-hidden rounded-lg aspect-[4/5] bg-blush-peach/30 border border-border-warm mb-4">
                    <span className={`absolute top-3 left-3 ${product.badgeColor} text-cocoa-ink font-label-sm px-2.5 py-1 rounded-lg border border-border-warm z-10 transition-transform duration-300 group-hover:scale-105`}>
                      {product.badge}
                    </span>
                    <img
                      alt={product.name}
                      className="w-full h-full object-cover interactive-img"
                      src={product.image}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-cocoa-ink/25 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                    {/* Heart wishlist button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(product.id);
                      }}
                      className={`absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center transition-colors cursor-pointer ${
                        wishlist.includes(product.id) ? 'text-terracotta-accent' : 'text-cocoa-ink/60 hover:text-terracotta-accent'
                      }`}
                      aria-label="Toggle wishlist"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        style={{ fontVariationSettings: wishlist.includes(product.id) ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        favorite
                      </span>
                    </button>
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(product);
                      }}
                      className="absolute bottom-3 left-3 right-3 flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-canvas-cream/95 text-cocoa-ink text-[12px] font-semibold tracking-wide opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 shadow-sm hover:bg-butter-yellow"
                    >
                      <span className="material-symbols-outlined text-[15px] text-terracotta-accent">
                        add_shopping_cart
                      </span>
                      <span>Quick Add</span>
                    </div>
                  </div>
                  <h3 className="font-headline-sm text-headline-sm text-cocoa-ink font-medium group-hover:text-terracotta-accent transition-colors">
                    {product.name}
                  </h3>
                  <p className="font-body-sm text-cocoa-ink/70 mt-1">
                    {product.desc}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between">
                  <span className="font-headline-sm text-[20px] text-cocoa-ink">₹{product.price}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(product);
                    }}
                    className="bg-terracotta-accent text-canvas-cream font-label-md px-4 py-2 rounded-lg hover:bg-secondary transition-all duration-200 flex items-center gap-1 hover:shadow-sm active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    <span>Add to Cart</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. THE PURE FOOD PROMISE (CRAFT USPs IN DEPTH) / ABOUT OUR STORY */}
      <section className="w-full py-space-xl bg-pistachio-light/40 border-b border-border-warm scroll-mt-24" id="about">
        <div id="our-promise" className="max-w-[1320px] mx-auto px-margin grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left: Storytelling Photograph with interactive hover */}
          <div className="lg:col-span-5 scroll-reveal is-revealed">
            <div className="relative bg-canvas-cream p-3.5 rounded-xl border border-border-warm shadow-[0_12px_32px_-4px_rgba(93,67,54,0.06)] group cursor-pointer picture-card">
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-surface-cream-subtle relative">
                <img
                  alt="Loving hands crushing spices on a traditional stone silbatta"
                  className="w-full h-full object-cover interactive-img"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAwGVZkQqh6a76cJpbBl8kwy0SGnfcQuUID7iHmI33xoBdWEcBlgK_vOARq_2BRqYAnj-RaCSW5N5j1brxD4G_h_yoIX7xRzuF625GMk2yR0hyKdgAreAqnJ4Kl8HLXyFdoqVi5QNpQ8T2kA73M_9eD5tqnVTHSJpzf3kbB_93Tdg4n_MJp5D-_TjRglPo-CBpQHHpUzgHrzWboUfy7ukZfc5aubxhiHNXnrxGbmzyfvupuYK1tr-HR"
                />
                <div className="absolute inset-0 bg-terracotta-accent/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
              </div>
              <div className="mt-3 p-3 bg-canvas-cream rounded-lg border border-border-warm flex items-center justify-between text-cocoa-ink group-hover:border-terracotta-accent/60 transition-colors">
                <span className="font-headline-sm text-[16px] italic">
                  &quot;Good food needs time, not factory machines.&quot;
                </span>
                <span className="font-label-sm text-cocoa-ink/60 uppercase">Heirloom Standard</span>
              </div>
            </div>
          </div>

          {/* Right: The 4 Core Craft USPs */}
          <div className="lg:col-span-7 space-y-6 scroll-reveal is-revealed" style={{ transitionDelay: '120ms' }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-canvas-cream border border-border-warm">
              <span className="material-symbols-outlined text-terracotta-accent text-[16px]">verified</span>
              <span className="font-label-sm text-cocoa-ink uppercase tracking-widest font-semibold">
                Our Promise to You
              </span>
            </div>
            <h2 className="font-headline-xl text-headline-xl text-cocoa-ink font-normal leading-tight">
              Made with Love, Just Like Home.
            </h2>
            <p className="font-body-lg text-body-lg text-cocoa-ink/80 leading-relaxed">
              At Yasha Naturals, we bring the familiar flavours of an Indian kitchen to your home. Every product
              reflects our love for traditional recipes and careful preparation.
            </p>

            {/* 4 Pillars Grid with smooth hover feedback */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* USP 1 */}
              <div className="p-4 rounded-xl bg-canvas-cream/80 border border-border-warm flex flex-col gap-2 transition-all duration-200 hover:border-cocoa-ink hover:shadow-sm">
                <div className="flex items-center gap-2 text-cocoa-ink">
                  <div className="w-8 h-8 rounded-lg bg-butter-yellow/60 border border-border-warm flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-terracotta-accent text-[18px]">
                      local_fire_department
                    </span>
                  </div>
                  <h3 className="font-headline-sm text-[18px] font-semibold text-cocoa-ink">100% Roasted</h3>
                </div>
                <p className="font-body-sm text-cocoa-ink/75 leading-relaxed">
                  Slow-roasted for a delicious crunch, without deep-frying in oil.
                </p>
              </div>

              {/* USP 2 */}
              <div className="p-4 rounded-xl bg-canvas-cream/80 border border-border-warm flex flex-col gap-2 transition-all duration-200 hover:border-cocoa-ink hover:shadow-sm">
                <div className="flex items-center gap-2 text-cocoa-ink">
                  <div className="w-8 h-8 rounded-lg bg-pistachio-light/70 border border-border-warm flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-terracotta-accent text-[18px]">spa</span>
                  </div>
                  <h3 className="font-headline-sm text-headline-sm text-[18px] font-semibold text-cocoa-ink">
                    No Palm Oil
                  </h3>
                </div>
                <p className="font-body-sm text-cocoa-ink/75 leading-relaxed">
                  Made without palm oil, using carefully chosen ingredients.
                </p>
              </div>

              {/* USP 3 */}
              <div className="p-4 rounded-xl bg-canvas-cream/80 border border-border-warm flex flex-col gap-2 transition-all duration-200 hover:border-cocoa-ink hover:shadow-sm">
                <div className="flex items-center gap-2 text-cocoa-ink">
                  <div className="w-8 h-8 rounded-lg bg-blush-peach/60 border border-border-warm flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-terracotta-accent text-[18px]">
                      handshake
                    </span>
                  </div>
                  <h3 className="font-headline-sm text-[18px] font-semibold text-cocoa-ink">
                    Completely Handmade
                  </h3>
                </div>
                <p className="font-body-sm text-cocoa-ink/75 leading-relaxed">
                  Made by hand in small batches, with care in every step.
                </p>
              </div>

              {/* USP 4 */}
              <div className="p-4 rounded-xl bg-canvas-cream/80 border border-border-warm flex flex-col gap-2 transition-all duration-200 hover:border-cocoa-ink hover:shadow-sm">
                <div className="flex items-center gap-2 text-cocoa-ink">
                  <div className="w-8 h-8 rounded-lg bg-dusty-rose/50 border border-border-warm flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-terracotta-accent text-[18px]">
                      check_circle
                    </span>
                  </div>
                  <h3 className="font-headline-sm text-[18px] font-semibold text-cocoa-ink">
                    No Preservatives
                  </h3>
                </div>
                <p className="font-body-sm text-cocoa-ink/75 leading-relaxed">
                  Made without added preservatives for simple, honest goodness.
                </p>
              </div>
            </div>
            <div className="pt-2"></div>
          </div>
        </div>
      </section>

      {/* 7. SOURCING WITH REVERENCE */}
      <section className="w-full py-space-xl bg-canvas-cream border-b border-border-warm" id="sourcing"></section>

      {/* 8. HOMEMADE GIFT BOXES AND CURATED COLLECTIONS */}
      <section className="w-full py-space-xl bg-dusty-rose/25 border-b border-border-warm scroll-mt-24" id="gift-boxes">
        <div className="max-w-[1320px] mx-auto px-margin space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 scroll-reveal is-revealed">
            <div>
              <span className="font-label-sm uppercase tracking-widest text-terracotta-accent">
                <span style={{ letterSpacing: '0.1em' }}>Gifts from Our Kitchen</span>
              </span>
              <h2 className="font-headline-xl text-headline-xl text-cocoa-ink font-normal mt-1">
                Thoughtful Homemade Gifts
              </h2>
              <p className="font-body-md text-cocoa-ink/75 mt-1">
                <span style={{ color: 'rgba(93, 67, 54, 0.75)' }}>
                  Share the flavours of home with our specially put-together gift boxes
                </span>
                <br />
              </p>
            </div>
            <a
              className="bg-terracotta-accent text-canvas-cream font-label-md px-6 py-2.5 rounded-lg hover:bg-secondary transition-colors duration-200 cursor-pointer"
              href="#gift-boxes"
              onClick={(e) => handleNavClick(e, 'gift-boxes')}
            >
              Shop Gift Collections
            </a>
          </div>

          {/* 3 Gift Collection Cards with interactive picture hover & staggered entrance */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Gift 1 */}
            <div
              className="bg-canvas-cream border border-border-warm rounded-xl p-5 flex flex-col justify-between group hover:border-cocoa-ink hover:shadow-[0_16px_32px_rgba(93,67,54,0.12)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed"
              style={{ transitionDelay: '0ms' }}
            >
              <div>
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-blush-peach/40 border border-border-warm mb-4 relative">
                  <img
                    alt="Gift hamper box of foundational Indian masalas"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDjN1IfDa4dbdMsSyf_VBKqdvoFjf2dT0xtBSVUGDgr1NbM9JPgO8kTzgXQbk9E2JA4WwNjLizNJsQpY-DWJb5ALxXzB5rkECoujkkCX0EgKLwPf8t5U6ogmKEi1__8_SGvs_GvL9wwspgGmTL1umhr0ypu1EKHcUHxvnLu-xFe--1PmBlpBcB3nzEGpWyU2AhAHR8kLgYU1QDKlEylmyEws-4uPM7Am6bqY_EzglU7sQSG2S6gyN4a"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-cocoa-ink/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute top-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    Gift Packaging
                  </span>
                </div>
                <span className="font-label-sm text-terracotta-accent uppercase">Spices Collection</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink mt-1 group-hover:text-terracotta-accent transition-colors">
                  The Everyday Masala Box
                </h3>
                <p className="font-body-sm text-cocoa-ink/75 mt-1">
                  Set of 4 stone-ground foundational cooking spices in embossed glass jars with handcrafted wooden scoop.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-headline-sm text-[20px] text-cocoa-ink">₹850</span>
                <button
                  onClick={() => addToCart({ id: 'gift-masala', name: 'The Everyday Masala Box', price: 850, image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDjN1IfDa4dbdMsSyf_VBKqdvoFjf2dT0xtBSVUGDgr1NbM9JPgO8kTzgXQbk9E2JA4WwNjLizNJsQpY-DWJb5ALxXzB5rkECoujkkCX0EgKLwPf8t5U6ogmKEi1__8_SGvs_GvL9wwspgGmTL1umhr0ypu1EKHcUHxvnLu-xFe--1PmBlpBcB3nzEGpWyU2AhAHR8kLgYU1QDKlEylmyEws-4uPM7Am6bqY_EzglU7sQSG2S6gyN4a' })}
                  className="bg-surface-cream-subtle border border-cocoa-ink text-cocoa-ink font-label-md px-4 py-1.5 rounded-lg hover:bg-blush-peach transition-colors"
                >
                  Select Box
                </button>
              </div>
            </div>

            {/* Gift 2 */}
            <div
              className="bg-canvas-cream border border-border-warm rounded-xl p-5 flex flex-col justify-between group hover:border-cocoa-ink hover:shadow-[0_16px_32px_rgba(93,67,54,0.12)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed"
              style={{ transitionDelay: '120ms' }}
            >
              <div>
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-butter-yellow/30 border border-border-warm mb-4 relative">
                  <img
                    alt="Artisanal healthy snack box with roasted mathris and millets"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDxCKIpiaQEx0VpKKTSmamPL3OQDiVioVZImHHWMX97ztoElIJTSWgLBpM8N9vaj7DL9At25z2NLo3Al_IFD75A66rP6LN9QA-FoOyrr1ANJXmWNF2ifFFk5Ub_hK_e5_kaGmCSsmHzM2g0799_fnh6cavtmcm2zMgzSHYYOp2j4ibIyBwS0KpWo4XWrWkrW1HjTNzvYh3tV1774PPPb1D73UPsKuwWlphMCSSjOPu2cEIHXho2w9Lr"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-cocoa-ink/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute top-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    Gift Packaging
                  </span>
                </div>
                <span className="font-label-sm text-terracotta-accent uppercase">Zero-Fry Crunch</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink mt-1 group-hover:text-terracotta-accent transition-colors">
                  The Roasted Namkeen Hamper
                </h3>
                <p className="font-body-sm text-cocoa-ink/75 mt-1">
                  Trio of 100% slow-roasted spiced mathris, roasted makhana, and crunchy millet crisps with zero palm oil.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-headline-sm text-[20px] text-cocoa-ink">₹780</span>
                <button
                  onClick={() => addToCart({ id: 'gift-namkeen', name: 'The Roasted Namkeen Hamper', price: 780, image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDxCKIpiaQEx0VpKKTSmamPL3OQDiVioVZImHHWMX97ztoElIJTSWgLBpM8N9vaj7DL9At25z2NLo3Al_IFD75A66rP6LN9QA-FoOyrr1ANJXmWNF2ifFFk5Ub_hK_e5_kaGmCSsmHzM2g0799_fnh6cavtmcm2zMgzSHYYOp2j4ibIyBwS0KpWo4XWrWkrW1HjTNzvYh3tV1774PPPb1D73UPsKuwWlphMCSSjOPu2cEIHXho2w9Lr' })}
                  className="bg-surface-cream-subtle border border-cocoa-ink text-cocoa-ink font-label-md px-4 py-1.5 rounded-lg hover:bg-blush-peach transition-colors"
                >
                  Select Box
                </button>
              </div>
            </div>

            {/* Gift 3 */}
            <div
              className="bg-canvas-cream border border-border-warm rounded-xl p-5 flex flex-col justify-between group hover:border-cocoa-ink hover:shadow-[0_16px_32px_rgba(93,67,54,0.12)] transition-all duration-300 cursor-pointer scroll-reveal picture-card is-revealed"
              style={{ transitionDelay: '240ms' }}
            >
              <div>
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-pistachio-light/40 border border-border-warm mb-4 relative">
                  <img
                    alt="Grand festive culinary hamper box"
                    className="w-full h-full object-cover interactive-img"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDawFb6A0GE6mx1y_CckAdfn6zBwh5X_poBPpUAxYbB3uNfsX1__lKRIdyXYu9EYUXiyWLUzt2MXURVNdCqI_90uUTPbT2g0_CdWYjYuxa-J1kDv3P2rsbNiGN8MoiqU2ewaNu_pdVuHqTdnQG2le8y9GbjuNgAXGGa_DuykTKx8VIjIonsLOv68EbZFF1g-5nFyUFSJndYzogd9c1DXNyTEJ8FFBUx7P4hnQTrVRSh_zdNGmxtvw-A"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-cocoa-ink/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                  <span className="absolute top-2.5 right-2.5 bg-canvas-cream/90 text-cocoa-ink text-[11px] font-semibold px-2 py-0.5 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    Gift Packaging
                  </span>
                </div>
                <span className="font-label-sm text-terracotta-accent uppercase">All 4 Categories</span>
                <h3 className="font-headline-sm text-headline-sm text-cocoa-ink mt-1 group-hover:text-terracotta-accent transition-colors">
                  Heritage Pantry Treasure Box
                </h3>
                <p className="font-body-sm text-cocoa-ink/75 mt-1">
                  Complete tasting collection: signature garam masala, native foxtail millets, stone chakki flour, and roasted namkeen.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-headline-sm text-[20px] text-cocoa-ink">₹1,450</span>
                <button
                  onClick={() => addToCart({ id: 'gift-treasure', name: 'Heritage Pantry Treasure Box', price: 1450, image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDawFb6A0GE6mx1y_CckAdfn6zBwh5X_poBPpUAxYbB3uNfsX1__lKRIdyXYu9EYUXiyWLUzt2MXURVNdCqI_90uUTPbT2g0_CdWYjYuxa-J1kDv3P2rsbNiGN8MoiqU2ewaNu_pdVuHqTdnQG2le8y9GbjuNgAXGGa_DuykTKx8VIjIonsLOv68EbZFF1g-5nFyUFSJndYzogd9c1DXNyTEJ8FFBUx7P4hnQTrVRSh_zdNGmxtvw-A' })}
                  className="bg-surface-cream-subtle border border-cocoa-ink text-cocoa-ink font-label-md px-4 py-1.5 rounded-lg hover:bg-blush-peach transition-colors"
                >
                  Select Box
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. CUSTOMER LOVE (COMMUNITY REVIEWS) */}
      <section className="w-full py-space-xl bg-canvas-cream border-b border-border-warm">
        <div className="max-w-[1320px] mx-auto px-margin space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2 scroll-reveal is-revealed">
            <span className="font-label-sm uppercase tracking-widest text-terracotta-accent">
              Customer testimonials
            </span>
            <h2 className="font-headline-xl text-headline-xl text-cocoa-ink font-normal">
              <p data-pm-slice="1 1 []">Kind Words from Our Customers</p>
            </h2>
            <div className="font-body-md text-cocoa-ink/75">
              <p data-pm-slice="1 1 []">
                We&apos;re happy to be part of your everyday meals and special moments
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Review 1 */}
            <div
              className="bg-surface-cream-subtle border border-border-warm rounded-xl p-6 flex flex-col justify-between space-y-4 hover:border-cocoa-ink hover:shadow-md transition-all duration-300 scroll-reveal is-revealed"
              style={{ transitionDelay: '0ms' }}
            >
              <div className="space-y-3">
                <div className="flex text-terracotta-accent">
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </div>
                <p className="font-headline-sm text-[18px] text-cocoa-ink italic leading-snug">
                  &quot;Finally, a roasted namkeen that isn&apos;t drenched in palm oil or deep fried! The roasted mathris are crisp, light on the stomach, and remind me of tea afternoons at my nani&apos;s home.&quot;
                </p>
              </div>
              <div className="pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-label-md text-cocoa-ink">Priya M.</span>
                <span className="font-body-sm text-cocoa-ink/60">Bengaluru</span>
              </div>
            </div>

            {/* Review 2 */}
            <div
              className="bg-blush-peach/30 border border-border-warm rounded-xl p-6 flex flex-col justify-between space-y-4 hover:border-cocoa-ink hover:shadow-md transition-all duration-300 scroll-reveal is-revealed"
              style={{ transitionDelay: '120ms' }}
            >
              <div className="space-y-3">
                <div className="flex text-terracotta-accent">
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </div>
                <p className="font-headline-sm text-[18px] text-cocoa-ink italic leading-snug">
                  &quot;The multi-millet stone chakki flour makes the softest rotis with immense earthy flavor. Knowing there are zero preservatives or maida gives us total peace of mind.&quot;
                </p>
              </div>
              <div className="pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-label-md text-cocoa-ink">Ananya S.</span>
                <span className="font-body-sm text-cocoa-ink/60">Delhi</span>
              </div>
            </div>

            {/* Review 3 */}
            <div
              className="bg-pistachio-light/30 border border-border-warm rounded-xl p-6 flex flex-col justify-between space-y-4 hover:border-cocoa-ink hover:shadow-md transition-all duration-300 scroll-reveal is-revealed"
              style={{ transitionDelay: '240ms' }}
            >
              <div className="space-y-3">
                <div className="flex text-terracotta-accent">
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </div>
                <p className="font-headline-sm text-[18px] text-cocoa-ink italic leading-snug">
                  &quot;The unpolished foxtail millets and hand-ground spices have transformed our weekday cooking. You can literally smell the honest difference in every single grain.&quot;
                </p>
              </div>
              <div className="pt-4 border-t border-border-warm flex items-center justify-between">
                <span className="font-label-md text-cocoa-ink">Kavita R.</span>
                <span className="font-body-sm text-cocoa-ink/60">Mumbai</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. NEWSLETTER & RECIPES */}
      <section className="w-full bg-canvas-cream pt-space-xl scroll-mt-24" id="recipes">
        <div className="max-w-[1320px] mx-auto px-margin">
          <div className="bg-butter-yellow/60 border border-border-warm rounded-xl p-8 md:p-12 text-center max-w-3xl mx-auto shadow-sm space-y-4 mb-16 scroll-reveal is-revealed">
            <span className="material-symbols-outlined text-terracotta-accent text-[32px]">
              local_cafe
            </span>
            <h3 className="font-headline-xl text-headline-xl text-cocoa-ink font-normal">
              A Little Taste of Home, Delivered
            </h3>
            <div className="font-body-md text-cocoa-ink/80 max-w-lg mx-auto">
              <p data-pm-slice="1 1 []">
                Get new recipes, kitchen tips and updates from Yasha Naturals straight to your inbox.
              </p>
            </div>
            <form
              className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 max-w-md mx-auto"
              onSubmit={async (e) => {
                e.preventDefault();
                const input = e.currentTarget.querySelector('input[type="email"]');
                const email = input ? input.value : '';
                const res = await subscribeNewsletter(email, 'home_footer');
                alert(res?.message || 'Thank you for subscribing! Your first heritage recipe newsletter is on its way.');
                if (input) input.value = '';
              }}
            >
              <input
                className="w-full bg-canvas-cream text-cocoa-ink placeholder-cocoa-ink/50 border border-border-warm rounded-lg px-4 py-3 focus:outline-none focus:border-cocoa-ink"
                placeholder="Enter your email address"
                required
                type="email"
              />
              <button
                className="w-full sm:w-auto bg-terracotta-accent text-canvas-cream font-label-md px-6 py-3 rounded-lg hover:bg-secondary transition-colors duration-200 shrink-0"
                type="submit"
              >
                Join Our Table
              </button>
            </form>
          </div>
        </div>
      </section>

        </>
      )}
      </main>

      {/* EDITORIAL MULTI-COLUMN FOOTER (Updated with 4 Categories and Craft Promise) */}
      <footer className="w-full bg-surface-cream-subtle border-t border-border-warm scroll-mt-24" id="contact">
        <div className="w-full px-margin py-space-xl max-w-[1320px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-border-warm">
            {/* Brand column with emblem image */}
            <div className="md:col-span-3 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  alt="Yasha Naturals Emblem"
                  className="h-16 w-auto object-contain cursor-pointer transition-transform duration-300 hover:scale-105"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBxA86yNhXdfXSXnKABTZOMohN8MSJ-g80ABuS2QXTwF62NQ-E38AaNd9yVIzrXeW6Nk4QAuEh8bEYoUR-85rpj6DoY_YsxcKwi7UuDIeCypdN8ugA8XbXmjvKxHQBT5gRNwOeuy5A83CLTpDl9xVUMNYtOg8Dw4Vef3m3LgwwkR-pNEPpwBtdNBT_YpuPGRZrdfPqjjMy3Q2nyHF9tl4fXHD3F_CvH8fqcJbHQIAlh5JWP1knbZitKcIC4C67PBy63qQ"
                  onClick={handleBackToHome}
                />
                <div
                  className="flex flex-col justify-center text-left cursor-pointer"
                  onClick={handleBackToHome}
                >
                  <span className="font-headline-xl text-[22px] text-cocoa-ink tracking-tight font-normal leading-none hover:text-terracotta-accent transition-colors">
                    YASHA
                  </span>
                  <span className="font-label-sm text-[10px] uppercase tracking-[0.25em] text-cocoa-ink/70 font-semibold mt-0.5">
                    NATURALS
                  </span>
                </div>
              </div>
              <p className="font-body-md text-cocoa-ink/75 max-w-sm leading-relaxed">
                Bringing the authentic taste of homemade Indian food to your kitchen—with pure spices, wholesome millets, fresh flours, and zero-fry snacks.
              </p>
              <div className="flex items-center space-x-3 pt-2 text-cocoa-ink">
                <a
                  className="w-8 h-8 rounded-lg bg-canvas-cream border border-border-warm flex items-center justify-center hover:text-terracotta-accent transition-colors"
                  href="#instagram"
                  aria-label="Instagram"
                >
                  <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                </a>
                <a
                  className="w-8 h-8 rounded-lg bg-canvas-cream border border-border-warm flex items-center justify-center hover:text-terracotta-accent transition-colors"
                  href="#facebook"
                  aria-label="Facebook"
                >
                  <span className="material-symbols-outlined text-[16px]">share</span>
                </a>
                <a
                  className="w-8 h-8 rounded-lg bg-canvas-cream border border-border-warm flex items-center justify-center hover:text-terracotta-accent transition-colors"
                  href="#pinterest"
                  aria-label="Pinterest"
                >
                  <span className="material-symbols-outlined text-[16px]">bookmark</span>
                </a>
              </div>
            </div>

            {/* Column 2: Shop */}
            <div className="md:col-span-2 space-y-3">
              <h4 className="font-headline-sm text-[18px] text-cocoa-ink font-medium">Shop</h4>
              <ul className="space-y-2">
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#category-spices"
                    onClick={(e) => handleNavClick(e, 'category-spices')}
                  >
                    Spices
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#category-millets"
                    onClick={(e) => handleNavClick(e, 'category-millets')}
                  >
                    Millets
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#category-flours"
                    onClick={(e) => handleNavClick(e, 'category-flours')}
                  >
                    Flours
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#category-roasted-namkeen"
                    onClick={(e) => handleNavClick(e, 'category-roasted-namkeen')}
                  >
                    Roasted Namkeen
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#shop-all"
                    onClick={(e) => handleNavClick(e, 'shop-all')}
                  >
                    All Products
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Our Story */}
            <div className="md:col-span-2 space-y-3">
              <h4 className="font-headline-sm text-[18px] text-cocoa-ink font-medium">Our Story</h4>
              <ul className="space-y-2">
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#about"
                    onClick={(e) => handleNavClick(e, 'about')}
                  >
                    About Our Kitchen
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#recipes"
                    onClick={(e) => handleNavClick(e, 'recipes')}
                  >
                    Traditional Recipes
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#our-promise"
                    onClick={(e) => handleNavClick(e, 'our-promise')}
                  >
                    Ethical Sourcing
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                  >
                    Contact Us
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 4: Help & Support */}
            <div className="md:col-span-2 space-y-3">
              <h4 className="font-headline-sm text-[18px] text-cocoa-ink font-medium">Help &amp; Support</h4>
              <ul className="space-y-2">
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                  >
                    Shipping &amp; Delivery
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                  >
                    Easy Returns
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                  >
                    FAQs
                  </a>
                </li>
                <li>
                  <a
                    className="text-on-surface-variant font-body-sm hover:text-terracotta-accent transition-colors duration-150 cursor-pointer"
                    href="#contact"
                    onClick={(e) => handleNavClick(e, 'contact')}
                  >
                    Customer Support
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 5: Our Promise */}
            <div className="md:col-span-3 space-y-3">
              <h4 className="font-headline-sm text-[18px] text-cocoa-ink font-medium">Our Promise</h4>
              <div className="space-y-2 text-cocoa-ink/75 font-body-sm">
                <p className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-terracotta-accent">
                    local_fire_department
                  </span>
                  100% Roasted (Never Fried)
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-terracotta-accent">spa</span>
                  No Palm Oil (Pure Cold-Pressed &amp; Ghee)
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-terracotta-accent">
                    handshake
                  </span>
                  Truly Handmade in Small Batches
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-terracotta-accent">
                    check_circle
                  </span>
                  Zero Preservatives or Chemicals
                </p>
              </div>
            </div>
          </div>

          {/* Copyright Note */}
          <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-cocoa-ink/70 font-body-sm gap-4">
            <p>© 2025 Yasha Naturals Artisanal Kitchens. Handcrafted with love. All rights reserved.</p>
            <p className="flex items-center gap-1 text-[12px]">
              <span>Made with warmth and care</span>
              <span className="material-symbols-outlined text-[14px] text-terracotta-accent">
                favorite
              </span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
