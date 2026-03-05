import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

import Swal from 'sweetalert2';

@Component({
  selector: 'app-recipe-details',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './recipe-details.component.html',
  styleUrls: ['./recipe-details.component.css']
})
export class RecipeDetailsComponent implements OnInit, OnDestroy {
  recipe: any = null;
  variations: string[] = [];
  activeImage: string = '';
  isFavorite: boolean = false;
  currentRating: number = 0;
  relatedRecipes: any[] = [];
  currentUserId: string | null = null;
  
  servings: number = 4;
  originalServings: number = 4;

  timerMinutes: number = 0;
  timerSeconds: number = 0;
  timerInterval: any;
  isTimerRunning: boolean = false;

  // ✅ מצב האקורדיון - כל הסקשנים פתוחים כברירת מחדל
  openSections = {
    description: true,
    instructions: true,
    tips: true
  };

  comments: any[] = [
    { name: 'מערכת', text: 'נשמח לשמוע את דעתכם על המתכון!', date: '2025' }
  ];
  newComment: string = '';

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.currentUserId = localStorage.getItem('user_id');
    
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.fetchRecipeDetails(id);
        this.stopTimer();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  fetchRecipeDetails(id: string) {
    this.http.get(`http://127.0.0.1:5000/api/recipes/${id}`).subscribe({
      next: (data: any) => {
        this.recipe = data;
        this.activeImage = data.image_path;
        this.originalServings = data.servings || 4;
        this.servings = this.originalServings;
        
        try {
          this.variations = JSON.parse(data.variation_paths || '[]');
        } catch (e) {
          this.variations = [];
        }
        
        this.fetchRelatedRecipes(data.category, data.id);
        this.checkIfFavorite();
        this.fetchUserRating();
      }
    });
  }

  fetchRelatedRecipes(category: string, currentId: number) {
    this.http.get<any[]>('http://127.0.0.1:5000/api/all_recipes').subscribe({
      next: (data) => {
        this.relatedRecipes = data
          .filter((r: any) => r.category === category && r.id !== currentId && r.is_approved)
          .slice(0, 4);
      }
    });
  }

  checkIfFavorite() {
    if (!this.currentUserId) return;
    
    this.http.get(`http://127.0.0.1:5000/api/favorites/${this.currentUserId}`).subscribe({
      next: (favorites: any) => {
        this.isFavorite = favorites.some((f: any) => f.id === this.recipe.id);
      }
    });
  }

  fetchUserRating() {
    if (!this.currentUserId) return;
    
    // כאן תוכל להוסיף endpoint שמחזיר את הדירוג של המשתמש למתכון ספציפי
  }

  getAdjustedAmount(amount: any): string {
    const num = parseFloat(amount);
    if (isNaN(num)) return amount;
    
    const ratio = this.servings / this.originalServings;
    const result = num * ratio;
    
    return Number.isInteger(result) ? result.toString() : result.toFixed(1);
  }

  // ✅ פונקציה חדשה - פתיחה/סגירה של סקשנים
  toggleAccordion(section: 'description' | 'instructions' | 'tips') {
    this.openSections[section] = !this.openSections[section];
  }

  startTimer(minutes: number) {
    if (this.isTimerRunning) this.stopTimer();
    
    this.timerMinutes = minutes;
    this.timerSeconds = 0;
    this.isTimerRunning = true;

    this.timerInterval = setInterval(() => {
      if (this.timerSeconds === 0) {
        if (this.timerMinutes === 0) {
          this.stopTimer();
          Swal.fire({
            title: 'הזמן עבר!',
            text: 'השלב הסתיים בהצלחה',
            icon: 'success',
            confirmButtonColor: '#d4af37'
          });
          return;
        }
        this.timerMinutes--;
        this.timerSeconds = 59;
      } else {
        this.timerSeconds--;
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    this.isTimerRunning = false;
  }

  toggleFavorite() {
    if (!this.currentUserId) {
      Swal.fire('גישה למחוברים', 'כדי לשמור מתכון באזור האישי יש להתחבר קודם', 'info');
      return;
    }
    
    this.http.post('http://127.0.0.1:5000/api/favorites/add', {
      user_id: this.currentUserId,
      recipe_id: this.recipe.id
    }).subscribe({
      next: () => {
        this.isFavorite = true;
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'נשמר במועדפים!',
          timer: 1500,
          showConfirmButton: false
        });
      }
    });
  }

  submitRating(stars: number) {
    if (!this.currentUserId) {
      Swal.fire('לא מחובר', 'יש להתחבר כדי לדרג', 'info');
      return;
    }
    
    this.http.post('http://127.0.0.1:5000/api/recipes/rate', {
      user_id: this.currentUserId,
      recipe_id: this.recipe.id,
      rating: stars
    }).subscribe({
      next: () => {
        this.currentRating = stars;
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `דירגת ${stars} כוכבים!`,
          timer: 1500,
          showConfirmButton: false
        });
      }
    });
  }

  sendEmailToUploader() {
    if (this.recipe?.uploader_email) {
      window.location.href = `mailto:${this.recipe.uploader_email}?subject=פנייה לגבי המתכון: ${this.recipe.title}`;
    } else {
      Swal.fire('אופס', 'לא ניתן ליצור קשר עם המפרסם', 'warning');
    }
  }

  getInitials(name: string): string {
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  addComment() {
    if (!this.newComment.trim()) return;
    
    const userName = localStorage.getItem('username') || 'אורח/ת';
    
    this.comments.unshift({
      name: userName,
      text: this.newComment,
      date: new Date().toLocaleDateString('he-IL')
    });
    
    this.newComment = '';
    
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'התגובה נוספה!',
      timer: 1500,
      showConfirmButton: false
    });
  }
}