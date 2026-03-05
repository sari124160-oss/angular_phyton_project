import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Router } from '@angular/router';

export interface UserData {
  username: string;
  role: 'Reader' | 'Uploader' | 'Admin';
  user_id: number;
  is_approved: boolean;
  can_upload: boolean;
  email?: string;
  phone?: string;
  address?: string;
  approval_request_pending?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly API_URL = 'http://127.0.0.1:5000/api';
  private currentUserSubject = new BehaviorSubject<UserData | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(
    private http: HttpClient, 
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    if (isPlatformBrowser(this.platformId)) {
      const user = localStorage.getItem('user');
      if (user) {
        try {
          const userData = JSON.parse(user);
          this.currentUserSubject.next(userData);
          console.log('👤 User loaded:', userData.username, `(${userData.role})`);
        } catch (e) {
          console.error('Error parsing user data:', e);
          localStorage.removeItem('user');
        }
      }
    }
  }

  // ==================== HELPER: GET HEADERS ====================
  
  /**
   * מחזיר headers עם user_id לכל בקשה שדורשת אימות
   */
  getAuthHeaders(): HttpHeaders {
    const user = this.getCurrentUser();
    if (!user) {
      return new HttpHeaders();
    }
    
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${user.user_id}`
    });
  }

  /**
   * מחזיר headers ללא Content-Type (למשל להעלאת קבצים)
   */
  getAuthHeadersWithoutContentType(): HttpHeaders {
    const user = this.getCurrentUser();
    if (!user) {
      return new HttpHeaders();
    }
    
    return new HttpHeaders({
      'Authorization': `Bearer ${user.user_id}`
    });
  }

  // ==================== AUTH METHODS ====================

  login(username: string, password: string): Observable<any> {
    return this.http.post(`${this.API_URL}/login`, { username, password }).pipe(
      tap((response: any) => {
        const userData: UserData = {
          username: response.username,
          role: response.role,
          user_id: response.user_id,
          is_approved: response.is_approved,
          can_upload: response.can_upload,
          email: response.email,
          phone: response.phone,
          address: response.address,
          approval_request_pending: response.approval_request_pending
        };
        
        if (isPlatformBrowser(this.platformId)) {
          localStorage.setItem('user', JSON.stringify(userData));
          localStorage.setItem('user_id', userData.user_id.toString());
          localStorage.setItem('username', userData.username);
        }
        
        this.currentUserSubject.next(userData);
        console.log('✅ Login successful:', {
          user: userData.username,
          role: userData.role,
          canUpload: userData.can_upload
        });
        
        // ניווט לפי תפקיד
        if (userData.role === 'Admin') {
          this.router.navigate(['/admin-dashboard']);
        } else {
          this.router.navigate(['/home']);
        }
      })
    );
  }

  register(username: string, password: string, email?: string, phone?: string, address?: string): Observable<any> {
    const payload: any = { username, password };
    if (email) payload.email = email;
    if (phone) payload.phone = phone;
    if (address) payload.address = address;
    return this.http.post(`${this.API_URL}/register`, payload);
  }
  
  logout(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('user');
      localStorage.removeItem('user_id');
      localStorage.removeItem('username');
    }
    this.currentUserSubject.next(null);
    console.log('👋 User logged out');
    this.router.navigate(['/login']);
  }

  getCurrentUser(): UserData | null {
    return this.currentUserSubject.value;
  }

  isLoggedIn(): boolean {
    return this.currentUserSubject.value !== null;
  }

  getUserId(): number | null {
    return this.currentUserSubject.value?.user_id || null;
  }

  getUsername(): string | null {
    return this.currentUserSubject.value?.username || null;
  }

  getUserRole(): 'Reader' | 'Uploader' | 'Admin' | null {
    return this.currentUserSubject.value?.role || null;
  }

  // ========================================
  // בדיקות הרשאות
  // ========================================

  /**
   * האם המשתמש הוא מנהל?
   */
  isAdmin(): boolean {
    return this.currentUserSubject.value?.role === 'Admin';
  }

  /**
   * האם המשתמש יכול להעלות מתכונים?
   * (Admin או Uploader מאושר)
   */
  canUploadRecipes(): boolean {
    const user = this.currentUserSubject.value;
    if (!user) return false;
    return user.can_upload === true;
  }

  /**
   * האם המשתמש יכול לגשת לפאנל מנהל?
   */
  canAccessAdminPanel(): boolean {
    return this.isAdmin();
  }

  /**
   * האם המשתמש הוא Reader (לא מאושר)?
   */
  isReader(): boolean {
    return this.currentUserSubject.value?.role === 'Reader';
  }

  /**
   * שליחת בקשה להיות מעלה תוכן
   */
  requestUploaderPermission(): Observable<any> {
    const userId = this.getUserId();
    if (!userId) {
      throw new Error('User not logged in');
    }
    return this.http.post(
      `${this.API_URL}/request_approval/${userId}`,
      {},
      { headers: this.getAuthHeaders() }
    );
  }

  /**
   * רענון נתוני משתמש מהשרת
   */
  refreshUserData(): Observable<any> {
    const userId = this.getUserId();
    if (!userId) {
      throw new Error('User not logged in');
    }
    
    return this.http.get(
      `${this.API_URL}/user/${userId}/status`,
      { headers: this.getAuthHeaders() }
    ).pipe(
      tap((response: any) => {
        const currentUser = this.currentUserSubject.value;
        if (currentUser) {
          const updatedUser: UserData = {
            ...currentUser,
            role: response.role,
            is_approved: response.is_approved,
            can_upload: response.can_upload
          };
          
          if (isPlatformBrowser(this.platformId)) {
            localStorage.setItem('user', JSON.stringify(updatedUser));
          }
          
          this.currentUserSubject.next(updatedUser);
          console.log('🔄 User data refreshed:', {
            role: updatedUser.role,
            canUpload: updatedUser.can_upload
          });
        }
      })
    );
  }

  /**
   * עדכון המשתמש הנוכחי
   */
  updateCurrentUser(user: UserData): void {
    this.currentUserSubject.next(user);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('user', JSON.stringify(user));
    }
  }

  /**
   * קבלת תיאור התפקיד בעברית
   */
  getRoleDisplayName(): string {
    const role = this.getUserRole();
    const roleNames: any = {
      'Admin': 'מנהל מערכת 👑',
      'Uploader': 'מעלה מתכונים ✅',
      'Reader': 'משתמש רגיל 👤'
    };
    return roleNames[role || ''] || 'אורח';
  }
}