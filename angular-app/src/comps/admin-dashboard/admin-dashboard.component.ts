import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';

interface ApprovalRequest {
  request_id: number;
  user_id: number;
  username: string;
  email: string;
  phone: string;
  created_at: string;
  status: string;
}

interface PendingRecipe {
  id: number;
  title: string;
  description: string;
  image_path: string;
  type: string;
  difficulty: string;
  prep_time: number;
  uploader_name: string;
  created_at: string;
}

interface AdminUser {
  user_id: number;
  username: string;
  email: string;
  phone: string;
  role: string;
  is_approved: boolean;
  is_approved_uploader: boolean; 
  is_blocked: boolean;
  created_at: string;
  recipe_count: number;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  approvalRequests: ApprovalRequest[] = [];
  pendingRecipes: PendingRecipe[] = [];
  allUsers: AdminUser[] = [];
  
  // Getter for HTML template
  get pendingUsers(): ApprovalRequest[] {
    return this.approvalRequests;
  }
  
  stats: any = {
    total_users: 0,
    total_recipes: 0,
    approved_recipes: 0,
    pending_recipes: 0,
    pending_approval_requests: 0
  };
  
  currentUser: any = null;
  activeTab: string = 'overview';
  
  messageUserId: number = 0;
  messageSubject: string = '';
  messageContent: string = '';
  
  newsletterSubject: string = '';
  newsletterContent: string = '';

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit(): void {
    const userJson = localStorage.getItem('user');
    if (!userJson) {
      Swal.fire('גישה נדחתה', 'עליך להתחבר כמנהל', 'error');
      this.router.navigate(['/login']);
      return;
    }

    this.currentUser = JSON.parse(userJson);
    
    if (this.currentUser.role !== 'Admin') {
      Swal.fire({
        icon: 'error',
        title: 'גישה נדחתה',
        text: 'אין לך הרשאות מנהל',
        confirmButtonText: 'חזור לדף הבית'
      }).then(() => {
        this.router.navigate(['/home']);
      });
      return;
    }

    console.log('✅ Admin logged in:', this.currentUser.username);
    this.fetchAllData();
  }

  fetchAllData() {
    this.fetchApprovalRequests();
    this.fetchPendingRecipes();
    this.fetchAllUsers();
    this.fetchStats();
  }

  // ==================== APPROVAL REQUESTS ====================
  
  fetchApprovalRequests() {
    this.http.get<ApprovalRequest[]>('http://127.0.0.1:5000/api/admin/pending_approval_requests').subscribe({
      next: (data) => {
        this.approvalRequests = data;
        console.log(`📋 Approval requests: ${data.length}`);
      },
      error: (err) => {
        console.error('❌ Error fetching approval requests:', err);
        Swal.fire('שגיאה', 'לא ניתן לטעון בקשות אישור', 'error');
      }
    });
  }

  approveUser(requestId: number, username: string = 'המשתמש') {
    Swal.fire({
      title: '✅ אישור משתמש',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם לאשר את <strong>${username}</strong> כמעלה מתכונים?
          </p>
          <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #166534; margin: 0;">
              ✓ המשתמש יוכל להעלות מתכונים ללא אישור נוסף
            </p>
          </div>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#64748b',
      confirmButtonText: '✓ כן, אשר!',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/approve_uploader/${requestId}`, {}).subscribe({
          next: () => {
            Swal.fire({
              icon: 'success',
              title: 'אושר בהצלחה! 🎉',
              text: `${username} הוא כעת מעלה תוכן מורשה`,
              timer: 2000,
              showConfirmButton: false
            });
            this.fetchAllData();
          },
          error: (err) => {
            console.error('Error approving user:', err);
            Swal.fire('שגיאה', 'אירעה שגיאה באישור המשתמש', 'error');
          }
        });
      }
    });
  }

  rejectUser(requestId: number, username: string = 'המשתמש') {
    Swal.fire({
      title: '❌ דחיית בקשה',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם לדחות את בקשת <strong>${username}</strong>?
          </p>
          <textarea id="reject-reason" class="swal2-textarea" placeholder="סיבת הדחייה (אופציונלי)"></textarea>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: '✗ כן, דחה',
      cancelButtonText: 'ביטול',
      preConfirm: () => {
        const textarea = document.getElementById('reject-reason') as HTMLTextAreaElement;
        return textarea.value;
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/reject_uploader/${requestId}`, {
          reason: result.value
        }).subscribe({
          next: () => {
            Swal.fire({
              icon: 'info',
              title: 'בקשה נדחתה',
              text: 'הבקשה נדחתה בהצלחה',
              timer: 1500,
              showConfirmButton: false
            });
            this.fetchAllData();
          },
          error: (err) => {
            console.error('Error rejecting user:', err);
            Swal.fire('שגיאה', 'אירעה שגיאה בדחיית הבקשה', 'error');
          }
        });
      }
    });
  }

  // ==================== RECIPES ====================
  
  fetchPendingRecipes() {
    this.http.get<PendingRecipe[]>('http://127.0.0.1:5000/api/admin/pending_recipes').subscribe({
      next: (data) => {
        this.pendingRecipes = data;
        console.log(`📋 Pending recipes: ${data.length}`);
      },
      error: (err) => {
        console.error('❌ Error fetching recipes:', err);
        Swal.fire('שגיאה', 'לא ניתן לטעון מתכונים ממתינים', 'error');
      }
    });
  }

  approveRecipe(recipeId: number, title?: string) {
    const displayTitle = title || 'המתכון';
    Swal.fire({
      title: '✅ אישור מתכון',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם לאשר ולפרסם את <strong>"${displayTitle}"</strong>?
          </p>
          <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #166534; margin: 0;">
              ✓ המתכון יופיע בגלריה הציבורית מיד
            </p>
          </div>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#64748b',
      confirmButtonText: '✓ כן, פרסם!',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/approve_recipe/${recipeId}`, {}).subscribe({
          next: () => {
            Swal.fire({
              icon: 'success',
              title: 'פורסם בהצלחה! 🎉',
              text: 'המתכון זמין כעת בגלריה',
              timer: 2000,
              showConfirmButton: false
            });
            this.fetchAllData();
          },
          error: () => Swal.fire('שגיאה', 'אירעה שגיאה באישור המתכון', 'error')
        });
      }
    });
  }

  rejectRecipe(recipeId: number, title?: string) {
    const displayTitle = title || 'המתכון';
    Swal.fire({
      title: '↩️ החזרה לתיקון',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם להחזיר את <strong>"${displayTitle}"</strong> לתיקון?
          </p>
          <div style="background: #fffbeb; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #92400e; margin: 0;">
              ⚠️ המתכון יוחזר למשתמש והוא יוכל לערוך ולשלוח שוב
            </p>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#f59e0b',
      cancelButtonColor: '#64748b',
      confirmButtonText: '↩️ כן, החזר',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/reject_recipe/${recipeId}`, {}).subscribe({
          next: () => {
            Swal.fire({
              icon: 'info',
              title: 'הוחזר לתיקון',
              text: 'המתכון הוחזר למשתמש',
              timer: 1500,
              showConfirmButton: false
            });
            this.fetchAllData();
          },
          error: () => Swal.fire('שגיאה', 'אירעה שגיאה בדחיית המתכון', 'error')
        });
      }
    });
  }

  deleteRecipe(recipeId: number, title?: string) {
    const displayTitle = title || 'המתכון';
    Swal.fire({
      title: '🗑️ מחיקה לצמיתות',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם למחוק את <strong>"${displayTitle}"</strong> לצמיתות?
          </p>
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #991b1b; margin: 0; font-weight: bold;">
              ⚠️ פעולה זו בלתי הפיכה!
            </p>
          </div>
        </div>
      `,
      icon: 'error',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: '🗑️ כן, מחק לצמיתות',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete(`http://127.0.0.1:5000/api/recipes/${recipeId}`).subscribe({
          next: () => {
            Swal.fire({
              icon: 'success',
              title: 'נמחק!',
              text: 'המתכון נמחק לצמיתות',
              timer: 1500,
              showConfirmButton: false
            });
            this.fetchAllData();
          },
          error: () => Swal.fire('שגיאה', 'אירעה שגיאה במחיקת המתכון', 'error')
        });
      }
    });
  }

  previewRecipe(recipeId: number) {
    window.open(`/recipe/${recipeId}`, '_blank');
  }

  // ==================== USER MANAGEMENT ====================
  
  fetchAllUsers() {
    this.http.get<AdminUser[]>('http://127.0.0.1:5000/api/admin/all_users').subscribe({
      next: (data) => {
        this.allUsers = data;
        console.log(`👥 Total users: ${data.length}`);
      },
      error: (err) => {
        console.error('❌ Error fetching users:', err);
        Swal.fire('שגיאה', 'לא ניתן לטעון משתמשים', 'error');
      }
    });
  }

  blockUser(userId: number, username: string) {
    Swal.fire({
      title: '🚫 חסימת משתמש',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם לחסום את <strong>${username}</strong>?
          </p>
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #991b1b; margin: 0;">
              ⚠️ המשתמש לא יוכל להתחבר למערכת
            </p>
          </div>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: '🚫 כן, חסום',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/block_user/${userId}`, {}).subscribe({
          next: () => {
            Swal.fire('נחסם!', `${username} נחסם בהצלחה`, 'success');
            this.fetchAllUsers();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו לחסום את המשתמש', 'error')
        });
      }
    });
  }

  unblockUser(userId: number, username: string) {
    Swal.fire({
      title: '✅ ביטול חסימה',
      text: `האם לבטל את חסימת ${username}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      confirmButtonText: '✅ כן, שחרר',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post(`http://127.0.0.1:5000/api/admin/unblock_user/${userId}`, {}).subscribe({
          next: () => {
            Swal.fire('שוחרר!', `${username} שוחרר מחסימה`, 'success');
            this.fetchAllUsers();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו לשחרר את המשתמש', 'error')
        });
      }
    });
  }

  deleteUser(userId: number, username: string) {
    Swal.fire({
      title: '🗑️ מחיקת משתמש',
      html: `
        <div style="text-align: center;">
          <p style="font-size: 1.1rem; margin: 20px 0;">
            האם למחוק את <strong>${username}</strong> לצמיתות?
          </p>
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="color: #991b1b; margin: 0; font-weight: bold;">
              ⚠️ כל המתכונים שלו יימחקו!
            </p>
          </div>
        </div>
      `,
      icon: 'error',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: '🗑️ כן, מחק',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete(`http://127.0.0.1:5000/api/admin/delete_user/${userId}`).subscribe({
          next: () => {
            Swal.fire('נמחק!', 'המשתמש נמחק לצמיתות', 'success');
            this.fetchAllUsers();
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו למחוק את המשתמש', 'error')
        });
      }
    });
  }

  // ==================== MESSAGES ====================
  
  sendMessageToUser() {
    if (!this.messageUserId || !this.messageContent.trim()) {
      Swal.fire('שגיאה', 'נא לבחור משתמש ולכתוב הודעה', 'error');
      return;
    }

    this.http.post('http://127.0.0.1:5000/api/admin/send_message', {
      user_id: this.messageUserId,
      subject: this.messageSubject || 'הודעה ממנהל המערכת',
      content: this.messageContent
    }).subscribe({
      next: () => {
        Swal.fire('נשלח!', 'ההודעה נשלחה למשתמש 📧', 'success');
        this.messageUserId = 0;
        this.messageSubject = '';
        this.messageContent = '';
      },
      error: () => Swal.fire('שגיאה', 'לא הצלחנו לשלוח את ההודעה', 'error')
    });
  }

  // ==================== NEWSLETTER ====================
  
  sendNewsletter() {
    if (!this.newsletterSubject.trim() || !this.newsletterContent.trim()) {
      Swal.fire('שגיאה', 'נא למלא נושא ותוכן', 'error');
      return;
    }

    Swal.fire({
      title: '📧 שליחת ניוזלטר',
      text: 'האם לשלוח את הניוזלטר לכל המנויים?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      confirmButtonText: '📧 כן, שלח!',
      cancelButtonText: 'ביטול'
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.post('http://127.0.0.1:5000/api/admin/send_newsletter', {
          subject: this.newsletterSubject,
          content: this.newsletterContent
        }).subscribe({
          next: (response: any) => {
            Swal.fire('נשלח!', `הניוזלטר נשלח ל-${response.count} מנויים 🎉`, 'success');
            this.newsletterSubject = '';
            this.newsletterContent = '';
          },
          error: () => Swal.fire('שגיאה', 'לא הצלחנו לשלוח את הניוזלטר', 'error')
        });
      }
    });
  }

  // ==================== STATS ====================
  
  fetchStats() {
    this.http.get<any>('http://127.0.0.1:5000/api/admin/stats').subscribe({
      next: (data) => {
        this.stats = data;
        console.log('📊 Stats loaded:', this.stats);
      },
      error: (err) => {
        console.error('❌ Error fetching stats:', err);
        Swal.fire('שגיאה', 'לא ניתן לטעון סטטיסטיקות', 'error');
      }
    });
  }

  // ==================== HELPERS ====================
  
  refreshData() {
    Swal.fire({
      title: 'מרענן נתונים...',
      timer: 1000,
      timerProgressBar: true,
      didOpen: () => Swal.showLoading()
    });
    this.fetchAllData();
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'לא ידוע';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('he-IL', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return 'תאריך לא תקין';
    }
  }

  getKashrutIcon(type: string): string {
    const icons: any = {
      'פרווה': '🟢',
      'חלבי': '🥛',
      'בשרי': '🥩'
    };
    return icons[type] || '🍽️';
  }

  getUserInitial(username: string): string {
    return username ? username.charAt(0).toUpperCase() : '?';
  }

  getDifficultyText(difficulty: string): string {
    const texts: any = {
      'easy': 'קל',
      'medium': 'בינוני',
      'hard': 'מאתגר'
    };
    return texts[difficulty] || difficulty;
  }

  getRoleBadgeColor(role: string): string {
    const colors: any = {
      'Admin': 'badge-admin',
      'Uploader': 'badge-uploader',
      'Reader': 'badge-reader'
    };
    return colors[role] || 'badge-default';
  }
}