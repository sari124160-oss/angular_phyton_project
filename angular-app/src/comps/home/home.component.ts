import {
  Component,
  OnInit,
  AfterViewInit,
  HostListener,
  Inject,
  PLATFORM_ID,
  NgZone
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2'; // וודא שהספרייה מותקנת: npm install sweetalert2

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, AfterViewInit {

  recentRecipes: any[] = [];
  allRecipes: any[] = [];
  filteredRecipes: any[] = [];

  heroImages = ['/home1.jpg', '/home2.jpg', '/home3.jpg'];
  currentHero = 0;
  newsletterTop = '50%';

  showNewsletter = false;
  showLoggedModal = false;

  newsletterEmail = '';
  searchTerm = '';
  showSearchResults = false;

  loginToast = false;
  contactSuccess = false;

  isBrowser: boolean;
  currentUserId: string | null = null;
  currentUser: any = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private ngZone: NgZone
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      const userJson = localStorage.getItem('user');
      if (userJson) {
        try {
          this.currentUser = JSON.parse(userJson);
          this.currentUserId = this.currentUser.user_id?.toString() || null;
        } catch (e) {
          console.error('Error parsing user data:', e);
        }
      }
    }

    this.fetchRecipes();

    if (this.isBrowser) {
      this.initHeroSlider();
      // שינוי: הניוזלטר יקפוץ רק אם אין משתמש מחובר
      if (!this.currentUser) {
        this.initNewsletterLogic();
      }
    }
  }

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      setTimeout(() => this.checkFadeIn(), 100);
    }
  }

  initHeroSlider() {
    this.ngZone.runOutsideAngular(() => {
      setInterval(() => {
        this.ngZone.run(() => {
          this.currentHero = (this.currentHero + 1) % this.heroImages.length;
        });
      }, 5000);
    });
  }

  initNewsletterLogic() {
    if (!this.isBrowser) return;
    
    const closed = sessionStorage.getItem('newsletterClosed');
    if (closed) return;

    setTimeout(() => {
      this.showNewsletter = true;
    }, 3000);
  }

  closeAllModals() {
    this.showNewsletter = false;
    this.showLoggedModal = false;
    if (this.isBrowser) {
      sessionStorage.setItem('newsletterClosed', 'true');
    }
  }

  closeNewsletter() {
    this.closeAllModals();
  }

  goToAuth(path: string) {
    this.closeAllModals();
    this.router.navigate([`/${path}`]);
  }

  submitNewsletter() {
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;
  
  if (!this.newsletterEmail || !this.newsletterEmail.trim()) {
    Swal.fire({
      icon: 'warning',
      title: 'חסר אימייל',
      text: 'נא להזין כתובת אימייל',
      confirmButtonColor: '#f1464c'
    });
    return;
  }

  if (!emailPattern.test(this.newsletterEmail)) {
    Swal.fire({
      icon: 'error',
      title: 'אופס...',
      text: 'נא להזין כתובת אימייל תקינה',
      confirmButtonColor: '#f1464c'
    });
    return;
  }

  this.http.post('http://127.0.0.1:5000/api/newsletter', {
    email: this.newsletterEmail.trim()
  }).subscribe({
    next: () => {
      Swal.fire({
        icon: 'success',
        title: 'נרשמת בהצלחה!',
        text: 'ספר המתכונים בדרך אליך',
        timer: 2000,
        showConfirmButton: false
      }).then(() => {
        this.downloadRecipeBook();
        this.closeAllModals();
        this.newsletterEmail = ''; // ✅ איפוס השדה
      });
    },
    error: (err) => {
      console.error('Newsletter error:', err);
      Swal.fire({
        icon: 'error',
        title: 'שגיאה',
        text: 'לא הצלחנו לרשום אותך. נסה שוב',
        confirmButtonColor: '#f1464c'
      });
    }
  });
}

  downloadRecipeBook() {
    if (!this.isBrowser) return;
    const link = document.createElement('a');
    link.href = 'assets/recipes-book.pdf';
    link.download = 'ספר-מתכונים.pdf';
    link.click();
  }

  fetchRecipes() {
    this.http.get<any[]>('http://127.0.0.1:5000/api/all_recipes')
      .subscribe(data => {
        this.allRecipes = data.filter(r => r.is_approved);
        const now = new Date();
        const weekAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));

        this.recentRecipes = this.allRecipes
          .filter(r => {
            if (!r.created_at) return false;
            const recipeDate = new Date(r.created_at);
            return recipeDate >= weekAgo;
          })
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, 8);
      });
  }

  toggleFavorite(recipe: any, event: Event) {
    event.stopPropagation();
    if (!this.currentUserId) {
      this.loginToast = true;
      setTimeout(() => this.loginToast = false, 3000);
      return;
    }
    this.http.post('http://127.0.0.1:5000/api/favorites/add', {
      user_id: this.currentUserId,
      recipe_id: recipe.id
    }).subscribe(() => {
      recipe.isFavorite = true;
    });
  }

  rateRecipe(recipeId: number, stars: number) {
    if (!this.currentUserId) {
      this.loginToast = true;
      setTimeout(() => this.loginToast = false, 3000);
      return;
    }
    this.http.post('http://127.0.0.1:5000/api/recipes/rate', {
      user_id: this.currentUserId,
      recipe_id: recipeId,
      rating: stars
    }).subscribe(() => {
      const recipe = this.recentRecipes.find(r => r.id === recipeId);
      if (recipe) recipe.user_rating = stars;
    });
  }

  onSearchChange() {
    const term = this.searchTerm.trim();
    if (!term) {
      this.filteredRecipes = [];
      this.showSearchResults = false;
      return;
    }

    const lowerTerm = term.toLowerCase();
    this.filteredRecipes = this.allRecipes.filter(r => 
      r.title?.toLowerCase().includes(lowerTerm) || 
      r.description?.toLowerCase().includes(lowerTerm) ||
      r.category?.toLowerCase().includes(lowerTerm)
    ).slice(0, 8);
    
    // שינוי: אם אין תוצאות - קופץ Swal
    if (this.filteredRecipes.length === 0 && term.length > 2) {
        Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'info',
            title: 'לא נמצא מתכון מבוקש...',
            showConfirmButton: false,
            timer: 2000
        });
    }

    this.showSearchResults = this.filteredRecipes.length > 0;
  }

  goToRecipe(id: number) {
    this.router.navigate(['/recipe', id]);
    this.closeSearch();
  }

  closeSearch() {
    this.filteredRecipes = [];
    this.searchTerm = '';
    this.showSearchResults = false;
  }

  sendContactEmail(name: string, email: string, message: string) {
    if (!name || !message) return;
    this.contactSuccess = true;
    setTimeout(() => this.contactSuccess = false, 4000);
  }

  @HostListener('window:scroll')
  onScroll() {
    if (this.isBrowser) this.checkFadeIn();
  }

  checkFadeIn() {
    if (!this.isBrowser) return;
    const els = document.querySelectorAll('.fade-slide');
    els.forEach(el => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
        el.classList.add('active');
      }
    });
  }
}