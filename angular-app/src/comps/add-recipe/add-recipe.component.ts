import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-add-recipe',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-recipe.component.html',
  styleUrls: ['./add-recipe.component.css']
})
export class AddRecipeComponent implements OnInit {
  
  masterCategories = [
    { id: 'main_dishes', name: 'מנות עיקריות', subs: [
      { id: 'meat', name: 'בשרי' }, 
      { id: 'chicken', name: 'עוף' }, 
      { id: 'fish', name: 'דגים' }, 
      { id: 'vegan', name: 'טבעוני' }
    ]},
    { id: 'salads', name: 'סלטים', subs: [
      { id: 'shabbat_salads', name: 'סלטים לשבת' }, 
      { id: 'cooked_salads', name: 'סלטים מבושלים' }, 
      { id: 'fresh_salads', name: 'סלטים חיים' }, 
      { id: 'pickles', name: 'חמוצים' }
    ]},
    { id: 'baking', name: 'אפייה ומתוקים', subs: [
      { id: 'cakes', name: 'עוגות' }, 
      { id: 'cookies', name: 'עוגיות' }, 
      { id: 'desserts', name: 'קינוחים' }, 
      { id: 'yeast', name: 'מאפי שמרים' }
    ]},
    { id: 'shabbat_holidays', name: 'שבתות וחגים', subs: [
      { id: 'shabbat_recipes', name: 'מתכוני שבת' }, 
      { id: 'passover', name: 'פסח' }, 
      { id: 'shavuot', name: 'שבועות' }, 
      { id: 'rosh_hashana', name: 'ראש השנה' }
    ]},
    { id: 'tosafot', name: 'תוספות', subs: [
      { id: 'rice', name: 'אורז' }, 
      { id: 'potatoes', name: 'תפו"א' }, 
      { id: 'pasta', name: 'פסטות' }, 
      { id: 'legumes', name: 'קטניות' }
    ]},
    { id: 'drinks', name: 'שתיה', subs: [
      { id: 'smoothies', name: 'שייקים' }, 
      { id: 'cocktails', name: 'קוקטיילים' }, 
      { id: 'hot_drinks', name: 'שתיה חמה' }
    ]},
    { id: 'kids', name: 'מתכונים לילדים', subs: [
      { id: 'easy_meals', name: 'ארוחות קלות' }, 
      { id: 'snacks', name: 'נשנושים' }, 
      { id: 'fun_food', name: 'אוכל צבעוני' }
    ]}
  ];

  recipe = {
    title: '',
    description: '',
    type: 'פרווה',
    category: '',
    subcategory: '',
    difficulty: 'medium',
    prep_time: 30,
    servings: 4,
    instructions: '',
    tips: '',
    flavor_profile: '',
    meal_time: '',
    cooking_method: '',
    season: ''
  };

  ingredients: any[] = [{ name: '', amount: '', unit: 'גרם' }];
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  activeSubCategories: any[] = [];

  constructor(
    private http: HttpClient, 
    private router: Router, 
    private authService: AuthService
  ) {}

  ngOnInit() {
    if (!this.authService.isLoggedIn()) {
      Swal.fire('אופס', 'עליך להתחבר כדי להוסיף מתכון', 'warning');
      this.router.navigate(['/login']);
      return;
    }

    if (!this.authService.canUploadRecipes()) {
      const userRole = this.authService.getUserRole();
      
      Swal.fire({
        title: 'דרושה הרשאה',
        html: `
          <p>התפקיד הנוכחי שלך: <strong>${userRole}</strong></p>
          <p>כדי להעלות מתכונים, עליך לקבל אישור <strong>חד-פעמי</strong> מהמנהל.</p>
          <p style="margin-top: 15px; color: #666;">לאחר האישור, תוכל להעלות מתכונים ללא הגבלה!</p>
        `,
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: '📧 שלח בקשת אישור למנהל',
        cancelButtonText: 'חזור לדף הבית'
      }).then((result) => {
        if (result.isConfirmed) {
          this.requestUploaderPermission();
        } else {
          this.router.navigate(['/home']);
        }
      });
    } else {
      const userRole = this.authService.getRoleDisplayName();
      console.log(`✅ User can upload recipes - Role: ${userRole}`);
    }
  }

  requestUploaderPermission() {
    this.authService.requestUploaderPermission().subscribe({
      next: (response) => {
        if (response.status === 'already_approved') {
          Swal.fire({
            icon: 'success',
            title: 'אתה כבר מאושר!',
            text: 'אתה יכול להעלות מתכונים. רענן את הדף.',
            confirmButtonText: 'רענן עכשיו'
          }).then(() => {
            this.authService.refreshUserData().subscribe(() => {
              window.location.reload();
            });
          });
        } else {
          Swal.fire({
            icon: 'success',
            title: 'הבקשה נשלחה!',
            html: `
              <p>בקשתך הועברה למנהל המערכת.</p>
              <p>נעדכן אותך ברגע שתאושר! 📧</p>
            `,
            confirmButtonText: 'הבנתי'
          }).then(() => {
            this.router.navigate(['/home']);
          });
        }
      },
      error: () => {
        Swal.fire('שגיאה', 'לא הצלחנו לשלוח את הבקשה. נסה שוב מאוחר יותר.', 'error');
      }
    });
  }

  onMasterCategoryChange() {
    const selected = this.masterCategories.find(m => m.id === this.recipe.category);
    this.activeSubCategories = selected ? selected.subs : [];
    this.recipe.subcategory = '';
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        Swal.fire('קובץ גדול מדי', 'גודל התמונה לא יכול לעלות על 5MB', 'warning');
        return;
      }

      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg'];
      if (!allowedTypes.includes(file.type)) {
        Swal.fire('סוג קובץ לא נתמך', 'אנא העלה תמונה בפורמט JPG או PNG', 'warning');
        return;
      }

      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => this.imagePreview = reader.result as string;
      reader.readAsDataURL(file);
    }
  }

  addIngredient() { 
    this.ingredients.push({ name: '', amount: '', unit: 'גרם' }); 
  }
  
  removeIngredient(index: number) { 
    if (this.ingredients.length > 1) {
      this.ingredients.splice(index, 1);
    }
  }

  submitRecipe() {
    const user = this.authService.getCurrentUser();
    if (!user) {
      Swal.fire('שגיאה', 'לא נמצא משתמש מחובר', 'error');
      this.router.navigate(['/login']);
      return;
    }

    if (!this.authService.canUploadRecipes()) {
      Swal.fire({
        icon: 'error',
        title: 'אין הרשאה',
        text: 'אין לך הרשאה להעלות מתכונים. שלח בקשה למנהל.',
        confirmButtonText: 'הבנתי'
      });
      return;
    }

    // וולידציות
    if (!this.recipe.title?.trim()) {
      Swal.fire('שדה חובה', 'אנא הזן כותרת למתכון', 'info');
      return;
    }

    if (!this.recipe.category) {
      Swal.fire('שדה חובה', 'אנא בחר קטגוריה ראשית', 'info');
      return;
    }

    if (!this.recipe.subcategory) {
      Swal.fire('שדה חובה', 'אנא בחר תת-קטגוריה', 'info');
      return;
    }

    if (!this.selectedFile) {
      Swal.fire('שדה חובה', 'אנא העלה תמונה למתכון', 'info');
      return;
    }

    const validIngredients = this.ingredients.filter(i => i.name?.trim());
    if (validIngredients.length === 0) {
      Swal.fire('שדה חובה', 'אנא הוסף לפחות רכיב אחד', 'info');
      return;
    }

    // יצירת FormData
    const formData = new FormData();
    formData.append('title', this.recipe.title.trim());
    formData.append('description', this.recipe.description?.trim() || '');
    formData.append('type', this.recipe.type);
    formData.append('category', this.recipe.category);
    formData.append('subcategory', this.recipe.subcategory);
    formData.append('difficulty', this.recipe.difficulty);
    formData.append('prep_time', this.recipe.prep_time.toString());
    formData.append('servings', this.recipe.servings.toString());
    formData.append('instructions', this.recipe.instructions?.trim() || '');
    formData.append('tips', this.recipe.tips?.trim() || '');
    formData.append('flavor_profile', this.recipe.flavor_profile || '');
    formData.append('meal_time', this.recipe.meal_time || '');
    formData.append('cooking_method', this.recipe.cooking_method || '');
    formData.append('season', this.recipe.season || '');
    formData.append('uploader_id', user.user_id.toString());
    formData.append('ingredients', JSON.stringify(validIngredients));
    formData.append('image', this.selectedFile);

    // ✅ הוספת Headers עם user_id - ללא Content-Type!
    const headers = this.authService.getAuthHeadersWithoutContentType();

    // Loading
    Swal.fire({
      title: 'שומר מתכון...',
      text: 'אנא המתן',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    console.log('📤 Sending recipe with user_id:', user.user_id);

    // ✅ שליחה עם Headers!
    this.http.post('http://127.0.0.1:5000/api/add_recipe', formData, { headers }).subscribe({
      next: (response: any) => {
        const isAutoApproved = response.auto_approved;
        
        Swal.fire({
          icon: 'success',
          title: 'הצלחה!',
          html: isAutoApproved 
            ? '<p><strong>המתכון נשמר ופורסם מיד!</strong></p><p>המתכון שלך כבר נמצא בגלריה הציבורית 🎉</p>'
            : '<p><strong>המתכון נשמר בהצלחה!</strong></p><p>המתכון נשלח לאישור מנהל ויפורסם בקרוב.</p>',
          confirmButtonText: isAutoApproved ? 'צפה בגלריה' : 'סגור'
        }).then(() => {
          if (isAutoApproved) {
            this.router.navigate(['/recipe-gallery']);
          } else {
            this.router.navigate(['/profile']);
          }
        });
      },
      error: (err) => {
        console.error('❌ Error submitting recipe:', err);
        
        Swal.fire({
          icon: 'error',
          title: 'שגיאה',
          text: err.error?.message || 'חלה תקלה בשמירת המתכון',
          footer: err.status === 403 ? 'אין לך הרשאה להעלות מתכונים' : 
                  err.status === 401 ? 'לא מחובר - התחבר מחדש' : '',
          confirmButtonText: 'סגור'
        });
      }
    });
  }
}