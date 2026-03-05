import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-recipe-gallery',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './recipe-gallery.component.html',
  styleUrls: ['./recipe-gallery.component.css']
})
export class RecipeGalleryComponent implements OnInit {

  isBrowser: boolean;

  allRecipes: any[] = [];
  filteredRecipes: any[] = [];
  isLoading: boolean = true;
  readonly SERVER_URL = 'http://127.0.0.1:5000/uploads/';

  searchQuery: string = '';
  selectedType: string = 'all';
  selectedCategory: string = 'all';
  selectedMaster: string = 'all';
  selectedDifficulty: string = 'all';
  maxTime: number = 180;
  sortBy: string = 'newest';

  showFridgeModal: boolean = false;
  showMoodModal: boolean = false;
  fridgeInput: string = '';
  selectedIngredients: string[] = [];
  allPossibleIngredients: string[] = [];
  filteredSuggestions: string[] = [];

  activeSubCategories: any[] = [];
  currentSlide = 0;
  currentUserId: string | null = null;
  currentUser: any = null;

  slides = [
    { img: 'assets/hero1.jpg', text: 'זורמים על בשר? כנסו לקטגוריית בשר' },
    { img: 'assets/hero2.jpg', text: 'בא לכם משהו מתוק? מחלקת האפייה מחכה לכם' },
    { img: 'assets/hero3.jpg', text: 'שבת בפתח? כל הסלטים הכי טובים כאן' }
  ];

  masterCategories = [
    { id: 'main_dishes', name: 'מנות עיקריות', img: 'main_dishes.jpg', subs: [
      { id: 'meat', name: 'בשרי' },
      { id: 'chicken', name: 'עוף' },
      { id: 'fish', name: 'דגים' },
      { id: 'vegan', name: 'טבעוני' }
    ]},
    { id: 'salads', name: 'סלטים', img: 'salads.jpg', subs: [
      { id: 'shabbat_salads', name: 'סלטים לשבת' },
      { id: 'cooked_salads', name: 'סלטים מבושלים' },
      { id: 'fresh_salads', name: 'סלטים חיים' },
      { id: 'pickles', name: 'חמוצים' }
    ]},
    { id: 'baking', name: 'אפייה ומתוקים', img: 'baking.jpg', subs: [
      { id: 'cakes', name: 'עוגות' },
      { id: 'cookies', name: 'עוגיות' },
      { id: 'desserts', name: 'קינוחים' },
      { id: 'yeast', name: 'מאפי שמרים' }
    ]},
    { id: 'shabbat_holidays', name: 'שבתות וחגים', img: 'shabbat.jpg', subs: [
      { id: 'shabbat_recipes', name: 'מתכוני שבת' },
      { id: 'passover', name: 'פסח' },
      { id: 'shavuot', name: 'שבועות' },
      { id: 'rosh_hashana', name: 'ראש השנה' }
    ]},
    { id: 'tosafot', name: 'תוספות', img: 'tosafot.jpg', subs: [
      { id: 'rice', name: 'אורז' },
      { id: 'potatoes', name: 'תפו"א' },
      { id: 'pasta', name: 'פסטות' },
      { id: 'legumes', name: 'קטניות' }
    ]},
    { id: 'drinks', name: 'שתיה', img: 'drinks.jpg', subs: [
      { id: 'smoothies', name: 'שייקים' },
      { id: 'cocktails', name: 'קוקטיילים' },
      { id: 'hot_drinks', name: 'שתיה חמה' }
    ]},
    { id: 'kids', name: 'מתכונים לילדים', img: 'kids.jpg', subs: [
      { id: 'easy_meals', name: 'ארוחות קלות' },
      { id: 'snacks', name: 'נשנושים' },
      { id: 'fun_food', name: 'אוכל צבעוני' }
    ]}
  ];

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      const userJson = localStorage.getItem('user');
      if (userJson) {
        this.currentUser = JSON.parse(userJson);
        this.currentUserId = this.currentUser.user_id?.toString() || null;
      }
    }

    this.fetchRecipes();

    setInterval(() => {
      this.currentSlide = (this.currentSlide + 1) % this.slides.length;
    }, 5000);
  }

  fetchRecipes() {
    this.isLoading = true;
    console.log('🔄 Fetching recipes from server...');
    
    this.http.get<any[]>('http://127.0.0.1:5000/api/all_recipes').subscribe({
      next: (data) => {
        console.log(`📦 Received ${data.length} total recipes`);
        
        this.allRecipes = data.filter(r => r.is_approved === true);
        console.log(`✅ Showing ${this.allRecipes.length} approved recipes`);
        
        this.extractIngredients();
        this.applyFilters();
        
        setTimeout(() => this.isLoading = false, 600);
      },
      error: (err) => {
        console.error('❌ Error fetching recipes:', err);
        Swal.fire('שגיאה', 'לא הצלחנו לטעון את המתכונים', 'error');
        this.isLoading = false;
      }
    });
  }

  extractIngredients() {
    const names = new Set<string>();
    this.allRecipes.forEach(r => {
      if (r.ingredients && Array.isArray(r.ingredients)) {
        r.ingredients.forEach((i: any) => {
          const name = (i.name || '').toLowerCase().trim();
          if (name) names.add(name);
        });
      }
    });
    this.allPossibleIngredients = Array.from(names).sort();
  }

  onFridgeInputChange() {
    const val = this.fridgeInput.toLowerCase().trim();
    if (val.length > 1) {
      this.filteredSuggestions = this.allPossibleIngredients
        .filter(i => i.includes(val) && !this.selectedIngredients.includes(i))
        .slice(0, 5);
    } else {
      this.filteredSuggestions = [];
    }
  }

  addIngredient(name?: string) {
    const val = (name || this.fridgeInput).trim().toLowerCase();
    if (val && !this.selectedIngredients.includes(val)) {
      this.selectedIngredients.push(val);
      this.fridgeInput = '';
      this.filteredSuggestions = [];
      this.applyFilters();
      this.scrollToRecipes(); // ✅ קפיצה למתכונים
    }
  }

  removeIngredient(index: number) {
    this.selectedIngredients.splice(index, 1);
    this.applyFilters();
    this.scrollToRecipes(); // ✅ קפיצה למתכונים
  }

  applyFilters() {
    console.log('🔍 Applying filters...', {
      search: this.searchQuery,
      type: this.selectedType,
      difficulty: this.selectedDifficulty,
      sortBy: this.sortBy,
      ingredients: this.selectedIngredients
    });

    const scoredRecipes = this.allRecipes.map(r => {
      let recipeIngs: string[] = [];
      
      if (r.ingredients && Array.isArray(r.ingredients)) {
        recipeIngs = r.ingredients.map((i: any) => 
          (i.name || '').toLowerCase().trim()
        ).filter(Boolean);
      }
      
      const recipeSet = new Set(recipeIngs);
      const common = this.selectedIngredients.filter(x => recipeSet.has(x)).length;
      const score = recipeSet.size > 0 ? (common / recipeSet.size) * 100 : 0;

      return { 
        ...r, 
        matchScore: Math.round(score), 
        matchCount: common,
        missingCount: recipeSet.size - common
      };
    });

    this.filteredRecipes = scoredRecipes.filter(r => {
      const matchesSearch = !this.searchQuery || 
        r.title?.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        r.description?.toLowerCase().includes(this.searchQuery.toLowerCase());
      
      const matchesType = this.selectedType === 'all' || r.type === this.selectedType;
      const matchesTime = !r.prep_time || r.prep_time <= this.maxTime;
      const matchesDifficulty = this.selectedDifficulty === 'all' || r.difficulty === this.selectedDifficulty;
      
      let matchesCategory = true;
      if (this.selectedCategory !== 'all') {
        matchesCategory = r.subcategory?.toLowerCase() === this.selectedCategory.toLowerCase();
      } else if (this.selectedMaster !== 'all') {
        matchesCategory = r.category?.toLowerCase() === this.selectedMaster.toLowerCase();
      }

      const matchesFridge = this.selectedIngredients.length === 0 || r.matchCount > 0;

      return matchesSearch && matchesType && matchesTime && matchesDifficulty && 
             matchesCategory && matchesFridge;
    });

    this.sortRecipes();

    console.log(`✅ Filtered to ${this.filteredRecipes.length} recipes`);
  }

  sortRecipes() {
    switch(this.sortBy) {
      case 'prep_time':
        this.filteredRecipes.sort((a, b) => (a.prep_time || 0) - (b.prep_time || 0));
        break;
      case 'rating':
        this.filteredRecipes.sort((a, b) => (b.average_rating || 0) - (a.average_rating || 0));
        break;
      case 'ingredients':
        this.filteredRecipes.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
        break;
      case 'newest':
      default:
        this.filteredRecipes.sort((a, b) => {
          const dateA = new Date(a.created_at || 0).getTime();
          const dateB = new Date(b.created_at || 0).getTime();
          return dateB - dateA;
        });
    }
  }

  selectMaster(master: any) {
    if (this.selectedMaster === master.id) {
      this.selectedMaster = 'all';
      this.activeSubCategories = [];
    } else {
      this.selectedMaster = master.id;
      this.activeSubCategories = master.subs;
    }
    this.selectedCategory = 'all';
    this.applyFilters();
    this.scrollToRecipes(); // ✅ קפיצה למתכונים
  }

  setCategory(catId: string) {
    this.selectedCategory = (this.selectedCategory === catId) ? 'all' : catId;
    this.applyFilters();
    this.scrollToRecipes(); // ✅ קפיצה למתכונים
  }

  resetFilters() {
    this.searchQuery = '';
    this.selectedType = 'all';
    this.selectedCategory = 'all';
    this.selectedMaster = 'all';
    this.selectedDifficulty = 'all';
    this.maxTime = 180;
    this.sortBy = 'newest';
    this.selectedIngredients = [];
    this.activeSubCategories = [];
    this.applyFilters();
  }

  // ✅ פונקציה חדשה - גלילה חלקה לאזור המתכונים
  scrollToRecipes() {
    if (this.isBrowser) {
      setTimeout(() => {
        const recipeSection = document.querySelector('.recipe-section');
        if (recipeSection) {
          recipeSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 300);
    }
  }

  toggleFavorite(event: Event, recipeId: number) {
    event.stopPropagation();
    
    if (!this.currentUserId) {
      Swal.fire('אופס', 'צריך להתחבר קודם', 'warning');
      return;
    }
    
    this.http.post('http://127.0.0.1:5000/api/favorites/add', {
      user_id: this.currentUserId,
      recipe_id: recipeId
    }).subscribe(() => {
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'נשמר במועדפים!',
        timer: 1500,
        showConfirmButton: false
      });
    });
  }

  getFilterTitle() {
    if (this.selectedIngredients.length > 0) {
      return `מתכונים עם ${this.selectedIngredients.length} רכיבים שיש לך`;
    }
    if (this.selectedCategory !== 'all') {
      const cat = this.activeSubCategories.find(s => s.id === this.selectedCategory);
      return cat ? cat.name : this.selectedCategory;
    }
    if (this.selectedMaster !== 'all') {
      const master = this.masterCategories.find(m => m.id === this.selectedMaster);
      return master ? master.name : 'מתכונים';
    }
    return 'כל המתכונים שלנו';
  }

  getDifficultyText(difficulty: string): string {
    const map: any = { 'easy': 'קל', 'medium': 'בינוני', 'hard': 'מאתגר' };
    return map[difficulty] || difficulty;
  }

  getStars(rating: number): string {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    return '★'.repeat(fullStars) + (halfStar ? '½' : '') + '☆'.repeat(5 - Math.ceil(rating));
  }

  // ✅ קפיצה אוטומטית כשמשתמש מחפש או משנה מיון
  onSearchChange() {
    this.applyFilters();
    this.scrollToRecipes();
  }

  onFilterChange() {
    this.applyFilters();
    this.scrollToRecipes();
  }

  // ✅ גלילה לראש העמוד
  scrollToTop() {
    if (this.isBrowser) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}