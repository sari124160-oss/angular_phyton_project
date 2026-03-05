import { Routes } from '@angular/router';
import { LoginRegisterComponent } from '../comps/login/login.component';
import { RecipeGalleryComponent } from '../comps/recipe-gallery/recipe-gallery.component';
import { RecipeDetailsComponent } from '../comps/recipe-details/recipe-details.component';
import { recipeSearchComponent } from '../comps/recipe-search/recipe-search.component';
import { UserProfileComponent } from '../comps/user-profile/user-profile.component';
import { AddRecipeComponent } from '../comps/add-recipe/add-recipe.component';
import { EditeRecipeComponent } from '../edite-recipe/edite-recipe.component';
import { FaqComponent } from '../comps/faq/faq.component';
import { HomeComponent } from '../comps/home/home.component';
import { AdminDashboardComponent } from '../comps/admin-dashboard/admin-dashboard.component';

export const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component:HomeComponent}, // או דף בית אחר אם יש לך
  { path: 'login', component: LoginRegisterComponent },
  { path: 'recipe-gallery', component: RecipeGalleryComponent },
  { path: 'recipe/:id', component: RecipeDetailsComponent },
  { path: 'add-recipe', component: AddRecipeComponent },
  { path: 'search', component: recipeSearchComponent }, // שימי לב: ב-Navbar כתבת /search
  { path: 'faq', component: FaqComponent },
  { path: 'edit-recipe/:id', component: EditeRecipeComponent },
  { path: 'profile', component: UserProfileComponent },
  { path: 'admin-dashboard', component: AdminDashboardComponent },
  // הוסיפי כאן נתיבים ל-faq ו-shop אם יצרת להם קומפוננטות
];