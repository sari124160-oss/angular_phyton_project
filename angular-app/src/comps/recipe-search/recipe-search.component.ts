
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-recipe-search',
 standalone: true, // אם אתה עובד בגרסה חדשה של אנגולר
  imports: [CommonModule, RouterModule, FormsModule], //
  templateUrl: './recipe-search.component.html',
  styleUrls: ['./recipe-search.component.css']
})
export class recipeSearchComponent implements OnInit {
  ingredientInput: string = '';
  userIngredients: string[] = [];
  results: any[] = [];
  isLoading: boolean = false;
  
  // השלמה אוטומטית
  allPossibleIngredients: string[] = []; 
  filteredSuggestions: string[] = [];
  
  readonly SERVER_URL = 'http://127.0.0.1:5000/uploads/';

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.loadAllIngredients();
  }

  // טעינת רשימת כל הרכיבים הקיימים במערכת להשלמה אוטומטית
  loadAllIngredients() {
    this.http.get<any[]>('http://127.0.0.1:5000/api/all_recipes').subscribe(recipes => {
      const names = new Set<string>();
      recipes.forEach(r => {
        const ings = typeof r.ingredients === 'string' ? JSON.parse(r.ingredients) : r.ingredients;
        ings?.forEach((i: any) => names.add((i.name || i).toLowerCase().trim()));
      });
      this.allPossibleIngredients = Array.from(names).sort();
    });
  }

  // פונקציה שרצה בכל הקלדה ומציעה השלמות
  onInputChange() {
    const val = this.ingredientInput.toLowerCase().trim();
    if (val.length > 1) {
      this.filteredSuggestions = this.allPossibleIngredients
        .filter(i => i.includes(val) && !this.userIngredients.includes(val))
        .slice(0, 5); // מציג רק 5 הצעות ראשונות
    } else {
      this.filteredSuggestions = [];
    }
  }

  selectSuggestion(ing: string) {
    this.ingredientInput = ing;
    this.addIngredient();
    this.filteredSuggestions = [];
  }

  addIngredient() {
    const val = this.ingredientInput.trim().toLowerCase();
    if (val && !this.userIngredients.includes(val)) {
      this.userIngredients.push(val);
      this.ingredientInput = '';
      this.filteredSuggestions = [];
      this.performSearch();
    }
  }

  removeIngredient(index: number) {
    this.userIngredients.splice(index, 1);
    this.userIngredients.length > 0 ? this.performSearch() : this.results = [];
  }

  // שלב האלגוריתם (לפי האפיון שלך)
  performSearch() {
    if (this.userIngredients.length === 0) return;
    this.isLoading = true;

    this.http.get<any[]>('http://127.0.0.1:5000/api/all_recipes').subscribe({
      next: (allRecipes) => {
        // שלב 1: הכנת ה-Set של המשתמש
        const userSet = new Set(this.userIngredients.map(i => i.toLowerCase().trim()));

        this.results = allRecipes
          .map(recipe => {
            // הכנת ה-Set של המתכון
            let raw = typeof recipe.ingredients === 'string' ? JSON.parse(recipe.ingredients) : recipe.ingredients;
            const recipeIngNames = raw.map((i: any) => (i.name || i).toLowerCase().trim());
            const recipeSet = new Set(recipeIngNames);

            // שלב 2: חישוב רכיבים משותפים (Intersection)
            const commonIngredients = [...userSet].filter(x => recipeSet.has(x));
            
            // שלב 3: חישוב ציון ההתאמה (Matching Score)
            // כמה מהרכיבים שצריך יש לי?
            const score = recipeSet.size > 0 
              ? (commonIngredients.length / recipeSet.size) * 100 
              : 0;

            return {
              ...recipe,
              score: Math.round(score),
              matchCount: commonIngredients.length,
              missingCount: recipeSet.size - commonIngredients.length
            };
          })
          // שלב 4: סינון (מעל 20%) ומיון לפי Score יורד
          .filter(r => r.score >= 10 || r.matchCount > 0) 
          .sort((a, b) => b.score - a.score);

        this.isLoading = false;
      },
      error: () => this.isLoading = false
    });
  }

  getDifficultyText(diff: string) {
    const map: any = { 'easy': 'קל', 'medium': 'בינוני', 'hard': 'מאתגר' };
    return map[diff] || diff;
  }
}