import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-edite-recipe',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './edite-recipe.component.html',
  styleUrl: './edite-recipe.component.css'
})
export class EditeRecipeComponent implements OnInit {
  recipeData: any = {
    title: '',
    description: '',
    instructions: '',
    prep_time: 0,
    type: '',
    difficulty: '',
    ingredients: []
  };
  isLoading: boolean = true;
  currentUserId: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.currentUserId = localStorage.getItem('user_id');
    
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      // ✅ תיקון: הסרת backticks - צריך להיות ()
      this.http.get(`http://127.0.0.1:5000/api/recipes/${id}`).subscribe({
        next: (data: any) => {
          this.recipeData = data;
          this.isLoading = false;
          
          // בדיקת הרשאות
          if (this.currentUserId && this.recipeData.uploader_id?.toString() !== this.currentUserId) {
            Swal.fire('שגיאה', 'אין לך הרשאה לערוך מתכון זה', 'error');
            this.router.navigate(['/profile']);
          }
        },
        error: (err) => {
          console.error('Error fetching recipe:', err);
          Swal.fire('שגיאה', 'לא הצלחנו לטעון את המתכון', 'error');
          this.router.navigate(['/profile']);
        }
      });
    }
  }

  saveChanges() {
    if (!this.recipeData.title || !this.recipeData.description) {
      Swal.fire('שגיאה', 'נא למלא את כל השדות החובה', 'warning');
      return;
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': this.currentUserId || ''
    });

    // ✅ תיקון: הסרת backticks
    this.http.put(
      `http://127.0.0.1:5000/api/recipes/${this.recipeData.id}`, 
      this.recipeData,
      { headers }
    ).subscribe({
      next: () => {
        Swal.fire({
          icon: 'success',
          title: 'הצלחה!',
          text: 'המתכון עודכן בהצלחה',
          confirmButtonColor: '#d4af37'
        });
        this.router.navigate(['/profile']);
      },
      error: (err) => {
        console.error('Error updating recipe:', err);
        Swal.fire('שגיאה', 'לא הצלחנו לשמור את השינויים', 'error');
      }
    });
  }

  cancel() {
    Swal.fire({
      title: 'האם לבטל?',
      text: 'השינויים לא ישמרו',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'כן, בטל',
      cancelButtonText: 'המשך עריכה',
      confirmButtonColor: '#d33'
    }).then((result) => {
      if (result.isConfirmed) {
        this.router.navigate(['/profile']);
      }
    });
  }
}