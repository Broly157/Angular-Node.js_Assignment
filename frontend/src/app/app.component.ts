import { Component } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, CommonModule],
  template: `
    <nav class="navbar">
      <div class="container">
        <h1>Product Management System</h1>
        <div class="nav-links">
          <a routerLink="/products" *ngIf="isLoggedIn()">Products</a>
          <a routerLink="/categories" *ngIf="isLoggedIn()">Categories</a>
          <a routerLink="/users" *ngIf="isLoggedIn()">Users</a>
          <button class="btn btn-secondary" *ngIf="isLoggedIn()" (click)="logout()">Logout</button>
          <a routerLink="/login" *ngIf="!isLoggedIn()">Login</a>
        </div>
      </div>
    </nav>
    <main class="container">
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .navbar {
      background-color: #333;
      color: white;
      padding: 15px 0;
      margin-bottom: 30px;
    }
    .navbar .container {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .navbar h1 {
      margin: 0;
      font-size: 24px;
    }
    .nav-links {
      display: flex;
      gap: 20px;
      align-items: center;
    }
    .nav-links a {
      color: white;
      text-decoration: none;
      font-weight: 500;
    }
    .nav-links a:hover {
      text-decoration: underline;
    }
  `]
})
export class AppComponent {
  constructor(private authService: AuthService) {}

  isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  logout(): void {
    this.authService.logout();
  }
}
