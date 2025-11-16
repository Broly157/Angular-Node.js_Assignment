import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService, User } from '../../services/user.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="users-container">
      <h2>Users Management</h2>

      <div *ngIf="error" class="alert alert-danger">{{ error }}</div>
      <div *ngIf="success" class="alert alert-success">{{ success }}</div>

      <div *ngIf="loading" class="loading">Loading...</div>

      <table class="table" *ngIf="!loading">
        <thead>
          <tr>
            <th>ID</th>
            <th>Email</th>
            <th>Created At</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let user of users">
            <td>{{ user.id }}</td>
            <td>{{ user.email }}</td>
            <td>{{ user.createdAt | date:'short' }}</td>
            <td>
              <button class="btn btn-secondary" (click)="openEditModal(user)">Edit</button>
              <button class="btn btn-danger" (click)="deleteUser(user.id)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="modal" *ngIf="showModal">
      <div class="modal-content">
        <h3>Edit User</h3>
        <form (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" [(ngModel)]="userForm.email" name="email" required>
          </div>
          <div class="form-group">
            <label>New Password (leave blank to keep current)</label>
            <input type="password" class="form-control" [(ngModel)]="userForm.password" name="password">
          </div>
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary">Save</button>
            <button type="button" class="btn btn-secondary" (click)="closeModal()">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .users-container {
      padding: 20px;
    }
    .modal {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    }
    .modal-content {
      background: white;
      padding: 30px;
      border-radius: 8px;
      width: 90%;
      max-width: 500px;
    }
    .modal-content h3 {
      margin-bottom: 20px;
    }
    .modal-actions {
      display: flex;
      gap: 10px;
      margin-top: 20px;
    }
    .table td button {
      margin-right: 5px;
    }
  `]
})
export class UsersComponent implements OnInit {
  users: User[] = [];
  loading = false;
  error = '';
  success = '';
  showModal = false;
  editingUser: User | null = null;
  userForm = {
    email: '',
    password: ''
  };

  constructor(private userService: UserService) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.userService.getUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load users';
        this.loading = false;
      }
    });
  }

  openEditModal(user: User): void {
    this.editingUser = user;
    this.userForm = {
      email: user.email,
      password: ''
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.editingUser = null;
  }

  onSubmit(): void {
    if (this.editingUser) {
      this.userService.updateUser(
        this.editingUser.id,
        this.userForm.email,
        this.userForm.password || undefined
      ).subscribe({
        next: () => {
          this.success = 'User updated successfully';
          this.closeModal();
          this.loadUsers();
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to update user';
        }
      });
    }
  }

  deleteUser(id: number): void {
    if (confirm('Are you sure you want to delete this user?')) {
      this.userService.deleteUser(id).subscribe({
        next: () => {
          this.success = 'User deleted successfully';
          this.loadUsers();
        },
        error: (err) => {
          this.error = 'Failed to delete user';
        }
      });
    }
  }
}
