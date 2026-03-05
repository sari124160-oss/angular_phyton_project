import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { AuthService, UserData } from '../auth.service'; // לוודא שהנתיב נכון

interface Reminder {
  id: number;
  title: string;
  description: string;
  recipe_id?: number;
  reminder_date?: string;
  is_completed: boolean;
  created_at: string;
}

interface Message {
  id: number;
  from: string;
  from_id: number;
  subject: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.css']
})
export class UserProfileComponent implements OnInit {
  currentUser: UserData | null = null;
  myRecipes: any[] = [];
  filteredRecipes: any[] = [];
  favoriteRecipes: any[] = [];
  reminders: Reminder[] = [];
  messages: Message[] = [];

  activeTab: string = 'my-recipes'; // my-recipes, favorites, reminders, messages, settings
  recipeFilter: string = 'all';

  // הגדרות
  newReminderTitle: string = '';
  newReminderDescription: string = '';
  messageToAdmin: string = '';
  messageSubject: string = '';

  // שינוי סיסמה
  oldPassword: string = '';
  newPassword: string = '';
  confirmPassword: string = '';

  // עדכון פרופיל
  editEmail: string = '';
  editPhone: string = '';
  editAddress: string = '';

  // הרשאות
  isRegularUser: boolean = false;
  isUploader: boolean = false;
  isAdmin: boolean = false;

  unreadMessagesCount: number = 0;

  constructor(
    private http: HttpClient,
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // קבלת המשתמש מה-AuthService
    const user = this.authService.getCurrentUser();

    if (!user) {
      Swal.fire('אופס', 'עליך להתחבר תחילה', 'warning');
      this.router.navigate(['/login']);
      return;
    }

    this.currentUser = user;

    // קביעת הרשאות
    this.isAdmin = this.authService.isAdmin();
    this.isUploader = this.authService.canUploadRecipes();
    this.isRegularUser = !this.isAdmin && !this.isUploader;

    // טעינת כל הנתונים
    this.loadAllData();
  }

  loadAllData() {
    this.fetchMyRecipes();
    this.loadFavorites();
    this.loadReminders();
    this.loadMessages();
  }

  // ==================== RECIPES ====================
  fetchMyRecipes() {
    if (!this.currentUser) return;
    this.http.get<any[]>(`http://127.0.0.1:5000/api/my_recipes/${this.currentUser.user_id}`).subscribe({
      next: (data) => {
        this.myRecipes = data;
        this.filteredRecipes = data;
        console.log('My recipes loaded:', data.length);
      },
      error: (err) => {
        console.error('Error fetching recipes:', err);
        Swal.fire('שגיאה', 'לא הצלחנו לטעון את המתכונים שלך', 'error');
      }
    });
  }

  filterRecipes() {
    if (this.recipeFilter === 'all') {
      this.filteredRecipes = this.myRecipes;
    } else if (this.recipeFilter === 'published') {
      this.filteredRecipes = this.myRecipes.filter(r => r.is_approved && r.is_public);
    } else if (this.recipeFilter === 'pending') {
      this.filteredRecipes = this.myRecipes.filter(r => r.is_public && !r.is_approved);
    } else if (this.recipeFilter === 'private') {
      this.filteredRecipes = this.myRecipes.filter(r => !r.is_public);
    }
  }

  shareRecipe(recipeId: number) {
    if (!this.isUploader && !this.isAdmin) {
      Swal.fire({
        title: 'אין הרשאה',
        html: `<p>רק משתמשי תוכן מאושרים יכולים לפרסם מתכונים.</p>
               <p style="margin-top: 10px;">האם לשלוח בקשה להיות מעלה תוכן?</p>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'כן, שלח בקשה',
        cancelButtonText: 'ביטול'
      }).then((result) => {
        if (result.isConfirmed) {
          this.requestApproval();
        }
      });
      return;
    }

    Swal.fire({
      title: 'פרסום מתכון',
      text: 'האם לפרסם את המתכון לקהילה?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'כן, פרסם',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/recipes/${recipeId}/share`, {}).subscribe({
          next: () => {
            Swal.fire('נשלח!', 'המתכון נשלח לאישור! 📧', 'success');
            this.fetchMyRecipes();
          },
          error: (err) => {
            Swal.fire('שגיאה', err.error?.message || 'לא הצלחנו לשלוח את המתכון', 'error');
          }
        });
      }
    });
  }

  editRecipe(recipeId: number) {
    this.router.navigate(['/edit-recipe', recipeId]);
  }

  deleteRecipe(recipeId: number) {
    Swal.fire({
      title: 'מחיקת מתכון',
      text: 'האם אתה בטוח? פעולה זו אינה הפיכה!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'כן, מחק!',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete(`http://127.0.0.1:5000/api/recipes/${recipeId}`).subscribe({
          next: () => {
            Swal.fire('נמחק!', 'המתכון נמחק בהצלחה', 'success');
            this.fetchMyRecipes();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו למחוק את המתכון', 'error')
        });
      }
    });
  }

  // ==================== FAVORITES ====================
  loadFavorites() {
    if (!this.currentUser) return;
    this.http.get<any[]>(`http://127.0.0.1:5000/api/favorites/${this.currentUser.user_id}`).subscribe({
      next: (data) => {
        this.favoriteRecipes = data;
        console.log('Favorites loaded:', data.length);
      },
      error: (err) => {
        console.error('Error loading favorites:', err);
        this.favoriteRecipes = [];
      }
    });
  }

  removeFromFavorites(recipeId: number) {
    if (!this.currentUser) return;
    Swal.fire({
      title: 'הסרה ממועדפים',
      text: 'האם להסיר מתכון זה?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'כן, הסר',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post('http://127.0.0.1:5000/api/favorites/remove', {
          user_id: this.currentUser!.user_id,
          recipe_id: recipeId
        }).subscribe({
          next: () => {
            Swal.fire('הוסר', 'המתכון הוסר מהמועדפים', 'success');
            this.loadFavorites();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו להסיר', 'error')
        });
      }
    });
  }

  // ==================== REMINDERS ====================
  loadReminders() {
    this.http.get<Reminder[]>('http://127.0.0.1:5000/api/reminders').subscribe({
      next: (data) => {
        this.reminders = data;
        console.log('Reminders loaded:', data.length);
      },
      error: (err) => {
        console.error('Error loading reminders:', err);
        this.reminders = [];
      }
    });
  }

  addReminder() {
    if (!this.newReminderTitle.trim()) {
      Swal.fire('אופס', 'אנא הזן כותרת לתזכורת', 'info');
      return;
    }

    this.http.post('http://127.0.0.1:5000/api/reminders', {
      title: this.newReminderTitle,
      description: this.newReminderDescription
    }).subscribe({
      next: () => {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'התזכורת נוספה!',
          timer: 1500,
          showConfirmButton: false
        });
        this.newReminderTitle = '';
        this.newReminderDescription = '';
        this.loadReminders();
      },
      error: () => Swal.fire('שגיאה', 'לא הצלחנו להוסיף תזכורת', 'error')
    });
  }

  toggleReminderComplete(reminder: Reminder) {
    this.http.post(`http://127.0.0.1:5000/api/reminders/${reminder.id}/complete`, {}).subscribe({
      next: () => {
        reminder.is_completed = !reminder.is_completed;
      },
      error: () => Swal.fire('שגיאה', 'לא הצלחנו לעדכן', 'error')
    });
  }

  deleteReminder(reminderId: number) {
    Swal.fire({
      title: 'מחיקת תזכורת',
      text: 'האם למחוק תזכורת זו?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'כן, מחק',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete(`http://127.0.0.1:5000/api/reminders/${reminderId}`).subscribe({
          next: () => {
            Swal.fire({
              toast: true,
              position: 'top-end',
              icon: 'success',
              title: 'התזכורת נמחקה',
              timer: 1500,
              showConfirmButton: false
            });
            this.loadReminders();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו למחוק', 'error')
        });
      }
    });
  }

  // ==================== MESSAGES ====================
  loadMessages() {
    this.http.get<Message[]>('http://127.0.0.1:5000/api/messages/inbox').subscribe({
      next: (data) => {
        this.messages = data;
        this.unreadMessagesCount = data.filter(m => !m.is_read).length;
        console.log('Messages loaded:', data.length);
      },
      error: (err) => {
        console.error('Error loading messages:', err);
        this.messages = [];
      }
    });
  }

  markMessageRead(message: Message) {
    if (message.is_read) return;

    this.http.post(`http://127.0.0.1:5000/api/messages/${message.id}/read`, {}).subscribe({
      next: () => {
        message.is_read = true;
        this.unreadMessagesCount--;
      },
      error: () => console.error('Failed to mark as read')
    });
  }

  sendMessageToAdmin() {
    if (!this.messageToAdmin.trim()) {
      Swal.fire('אופס', 'אנא כתוב הודעה', 'info');
      return;
    }

    this.http.post('http://127.0.0.1:5000/api/messages/to_admin', {
      subject: this.messageSubject || 'הודעה ממשתמש',
      content: this.messageToAdmin
    }).subscribe({
      next: () => {
        Swal.fire('נשלח!', 'ההודעה נשלחה למנהל 📧', 'success');
        this.messageToAdmin = '';
        this.messageSubject = '';
      },
      error: () => Swal.fire('שגיאה', 'לא הצלחנו לשלוח את ההודעה', 'error')
    });
  }

  // ==================== SETTINGS ====================
  changePassword() {
    if (!this.oldPassword || !this.newPassword || !this.confirmPassword) {
      Swal.fire('שגיאה', 'נא למלא את כל השדות', 'error');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      Swal.fire('שגיאה', 'הסיסמאות אינן תואמות', 'error');
      return;
    }

    if (this.newPassword.length < 6) {
      Swal.fire('שגיאה', 'הסיסמה חייבת להיות לפחות 6 תווים', 'error');
      return;
    }

    this.http.post('http://127.0.0.1:5000/api/user/change_password', {
      old_password: this.oldPassword,
      new_password: this.newPassword
    }).subscribe({
      next: () => {
        Swal.fire('הצלחה!', 'הסיסמה שונתה בהצלחה', 'success');
        this.oldPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
      },
      error: (err) => {
        Swal.fire('שגיאה', err.error?.message || 'לא הצלחנו לשנות את הסיסמה', 'error');
      }
    });
  }

  updateProfile() {
    if (!this.currentUser) return;

    this.http.put('http://127.0.0.1:5000/api/user/update_profile', {
      email: this.editEmail || this.currentUser.email,
      phone: this.editPhone || this.currentUser.phone,
      address: this.editAddress || this.currentUser.address
    }).subscribe({
      next: () => {
        Swal.fire('עודכן!', 'הפרופיל עודכן בהצלחה', 'success');
        
        // ✅ עדכון נכון של המשתמש
        if (this.currentUser) {
          this.currentUser.email = this.editEmail || this.currentUser.email;
          this.currentUser.phone = this.editPhone || this.currentUser.phone;
          this.currentUser.address = this.editAddress || this.currentUser.address;
          
          // ✅ שימוש במתודה הציבורית!
          this.authService.updateCurrentUser(this.currentUser);
        }
      },
      error: (err) => {
        Swal.fire('שגיאה', err.error?.message || 'לא הצלחנו לעדכן את הפרופיל', 'error');
      }
    });
  }

  // ==================== APPROVAL REQUEST ====================
  requestApproval() {
    if (!this.currentUser) return;

    if (this.isUploader || this.isAdmin) {
      Swal.fire('כבר מאושר', 'אתה כבר משתמש מאושר!', 'info');
      return;
    }

    Swal.fire({
      title: 'בקשה להיות מעלה תוכן',
      text: 'האם ברצונך לבקש הרשאה להעלות מתכונים לקהילה?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'כן, שלח בקשה!',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        // ✅ שימוש ב-endpoint הנכון עם user_id ב-URL!
        this.http.post(`http://127.0.0.1:5000/api/request_approval/${this.currentUser!.user_id}`, {})
          .subscribe({
            next: (response: any) => {
              console.log('✅ Approval request response:', response);
              
              if (response.status === 'already_approved' || response.status === 'already_admin') {
                Swal.fire('כבר מאושר', 'אתה כבר משתמש מאושר!', 'info');
              } else if (response.status === 'already_pending') {
                Swal.fire('בקשה קיימת', 'יש לך כבר בקשה ממתינה', 'info');
              } else {
                Swal.fire({
                  title: 'הבקשה נשלחה!',
                  text: 'הבקשה שלך נשלחה למנהל. נעדכן אותך בהקדם 📧',
                  icon: 'success'
                });
                
                // ✅ עדכון נכון של המשתמש
                if (this.currentUser) {
                  this.currentUser.approval_request_pending = true;
                  this.authService.updateCurrentUser(this.currentUser);
                }
              }
            },
            error: (err) => {
              console.error('❌ Approval request error:', err);
              Swal.fire('שגיאה', err.error?.message || 'לא הצלחנו לשלוח את הבקשה', 'error');
            }
          });
      }
    });
  }

  // ==================== HELPERS ====================
  getKashrutIcon(type: string): string {
    const icons: any = {
      'פרווה': '🟢',
      'חלבי': '🥛',
      'בשרי': '🥩',
      'Parve': '🟢',
      'Dairy': '🥛',
      'Meat': '🥩'
    };
    return icons[type] || '🍽️';
  }

  getUserRoleText(): string {
    if (this.isAdmin) return 'מנהל מערכת 👑';
    if (this.isUploader) return 'מעלה מתכונים מאושר ✅';
    return 'משתמש רגיל 👤';
  }

  formatDate(dateString: string): string {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('he-IL', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateString;
    }
  }
}