import { ChangeDetectionStrategy, Component, inject, input, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ResourceService } from '../../core/services/resource.service';
import { SubmissionService } from '../../core/services/submission.service';
import { AuthService } from '../../core/services/auth.service';
import { Resource } from '../../core/models/resource.model';
import { ReportSubmission } from '../../core/models/submission.model';
import { AssignTeamDialogComponent, AssignTeamDialogResult } from '../../shared/components/assign-team-dialog';
import { ManageLocksDialogComponent } from '../../shared/components/manage-locks-dialog';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog';

@Component({
  selector: 'app-event-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="content-container">
      <a mat-button routerLink="/practice-events" class="back-link">
        <mat-icon>arrow_back</mat-icon>
        Back to Practice Events
      </a>

      @if (loading()) {
        <div class="loading-container">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else if (loadError()) {
        <div class="not-found" role="alert">
          <mat-icon>error_outline</mat-icon>
          <h2>Unable to load event</h2>
          <p>{{ loadError() }}</p>
          <a mat-button routerLink="/practice-events">Return to Practice Events</a>
        </div>
      } @else if (event()) {
        <h1 class="page-title">{{ event()!.title }}</h1>
        <p class="event-summary">{{ event()!.summary }}</p>

        <mat-card class="info-card">
          <mat-card-content>
            <div class="info-grid">
              <div class="info-item">
                <mat-icon>timer</mat-icon>
                <div>
                  <strong>Time Limit</strong>
                  <p>50 minutes</p>
                </div>
              </div>
              <div class="info-item">
                <mat-icon>description</mat-icon>
                <div>
                  <strong>Format</strong>
                  <p>Read the prompt, then complete a step-by-step report</p>
                </div>
              </div>
              <div class="info-item">
                <mat-icon>checklist</mat-icon>
                <div>
                  <strong>Sections</strong>
                  <p>Prompt, Variables, Procedure, Data, Statistics, CER, and more</p>
                </div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <div class="start-section">
          <mat-card class="start-card">
            <mat-card-content>
              <mat-icon class="start-icon">play_circle</mat-icon>
              <h2>Ready to begin?</h2>
              <p>
                When you click "Begin Event", the timer will start and you'll see
                the event prompt. Work through each section of the report within
                the time limit.
              </p>
              @if (!isCoach() && myTeamAssignments().length > 0) {
                <div class="assigned-teams">
                  @for (assignment of myTeamAssignments(); track assignment.id; let index = $index) {
                    <section class="assigned-team">
                      <h3>Assigned Team {{ index + 1 }}</h3>
                      <p><strong>Teammates:</strong> {{ teammateNames(assignment) }}</p>
                      @if (assignment.status === 'draft') {
                        <button
                          mat-flat-button
                          class="start-button"
                          (click)="startAssignment(assignment)"
                        >
                          <mat-icon>group</mat-icon>
                          {{ assignment.timerStartedAt ? 'Join Team Event' : 'Begin Team Event' }}
                        </button>
                      } @else {
                        <a mat-stroked-button [routerLink]="['/submissions', assignment.id]">
                          <mat-icon>visibility</mat-icon>
                          View Submitted Report
                        </a>
                      }
                    </section>
                  }
                </div>
              } @else if (submittedReport()) {
                <mat-icon class="submitted-icon">check_circle</mat-icon>
                <p class="submitted-note">Your report has been submitted for coach review.</p>
              } @else if (hasDraft()) {
                <div class="draft-actions">
                  <button
                    mat-flat-button
                    class="start-button"
                    (click)="startReport()"
                  >
                    <mat-icon>edit</mat-icon>
                    Continue Report
                  </button>
                  <button
                    mat-stroked-button
                    class="new-report-button"
                    (click)="startNewReport()"
                  >
                    <mat-icon>add</mat-icon>
                    Start New Report
                  </button>
                </div>
                <p class="draft-note">You have an in-progress draft for this event.</p>
              } @else {
                <button
                  mat-flat-button
                  class="start-button"
                  (click)="startReport()"
                >
                  <mat-icon>play_arrow</mat-icon>
                  Begin Event
                </button>
              }
            </mat-card-content>
          </mat-card>
        </div>

        @if (isCoach()) {
          <mat-card class="coach-card">
            <mat-card-header>
              <mat-icon mat-card-avatar>admin_panel_settings</mat-icon>
              <mat-card-title>Coach: Team Management</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              @if (!isEventVisible()) {
                <p class="visibility-warning" role="status">
                  <mat-icon>visibility_off</mat-icon>
                  This practice event is hidden. Make it visible before assigning it to a team.
                </p>
              }
              @if (teamDrafts().length === 0) {
                <p>No team drafts exist for this event.</p>
                <button
                  mat-flat-button
                  (click)="assignTeam()"
                  [disabled]="!isEventVisible()"
                  matTooltip="Make this event visible on the Practice Events page before assigning a team"
                >
                  <mat-icon>group_add</mat-icon>
                  Assign Team to Event
                </button>
              } @else {
                @for (draft of teamDrafts(); track draft.id) {
                  <div class="team-draft-row">
                    <div class="team-draft-info">
                      <strong>{{ teamMemberNames(draft) }}</strong>
                      <span>{{ (draft.teamMemberUids ?? []).length }} members</span>
                    </div>
                    <div class="team-draft-actions">
                      <button mat-icon-button (click)="editTeam(draft)" aria-label="Edit team assignment">
                        <mat-icon>edit</mat-icon>
                      </button>
                      <button mat-stroked-button (click)="manageLocks(draft.id!)">
                        <mat-icon>lock_open</mat-icon>
                        Manage Locks
                      </button>
                      <button mat-icon-button color="warn" (click)="cancelTeam(draft)" aria-label="Cancel team assignment">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                  </div>
                }
                <button
                  mat-flat-button
                  (click)="assignTeam()"
                  class="assign-another"
                  [disabled]="!isEventVisible()"
                  matTooltip="Make this event visible on the Practice Events page before assigning a team"
                >
                  <mat-icon>group_add</mat-icon>
                  Assign Another Team
                </button>
              }
            </mat-card-content>
          </mat-card>
        }
      } @else {
        <div class="not-found">
          <mat-icon>error_outline</mat-icon>
          <h2>Event not found</h2>
          <a mat-button routerLink="/practice-events">Return to Practice Events</a>
        </div>
      }
    </div>
  `,
  styles: `
    .back-link { margin-bottom: 16px; }
    .loading-container { display: flex; justify-content: center; padding: 48px; }

    .event-summary {
      color: #666;
      font-size: 16px;
      margin: -16px 0 24px;
    }

    .info-card { margin-bottom: 24px; }

    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      padding: 8px 0;
    }

    .info-item {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }

    .info-item mat-icon {
      flex-shrink: 0;
      color: #1565c0;
      font-size: 28px;
      width: 28px;
      height: 28px;
      margin-top: 2px;
    }

    .info-item p { margin: 4px 0 0; color: #666; font-size: 14px; }

    .start-section { text-align: center; padding: 16px 0; }

    .start-card {
      max-width: 480px;
      margin: 0 auto;
    }

    .start-card mat-card-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 32px 24px;
      text-align: center;
    }

    .start-icon {
      font-size: 56px;
      width: 56px;
      height: 56px;
      color: #1565c0;
      margin-bottom: 8px;
    }

    .start-card h2 { margin: 0 0 8px; font-weight: 400; }
    .start-card p { color: #666; font-size: 14px; max-width: 360px; margin: 0 0 20px; }

    .start-button { height: 48px; font-size: 16px; padding: 0 32px; }

    .draft-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .new-report-button { height: 48px; font-size: 16px; padding: 0 24px; }
    .draft-note {
      color: #1565c0;
      font-size: 13px;
      margin: 12px 0 0;
      font-style: italic;
    }

    .submitted-icon {
      font-size: 48px; width: 48px; height: 48px; color: #2e7d32;
      margin-bottom: 8px;
    }
    .submitted-note {
      color: #2e7d32; font-size: 15px; font-weight: 500;
    }

    .team-live-info {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
    }
    .live-timer-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 14px;
      border-radius: 24px;
      background: color-mix(in srgb, var(--primary-color, #1565c0) 12%, transparent);
      color: var(--primary-color, #1565c0);
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      font-size: 16px;
    }
    .live-timer-badge.warning { background: #fff3e0; color: #e65100; }
    .live-timer-badge.danger { background: #ffebee; color: #c62828; }
    .active-editors-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: #2e7d32;
      font-weight: 500;
    }
    .active-editors-badge mat-icon {
      font-size: 18px; width: 18px; height: 18px;
    }

    .not-found { text-align: center; padding: 48px 16px; color: #666; }
    .not-found mat-icon { font-size: 48px; width: 48px; height: 48px; color: #bbb; }

    .coach-card {
      margin-top: 24px;
    }

    .coach-card mat-card-content {
      padding-top: 8px;
    }

    .team-draft-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 8px 0;
      border-bottom: 1px solid #eee;
    }

    .team-draft-info,
    .team-draft-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .team-draft-info {
      align-items: flex-start;
      flex-direction: column;
      min-width: 0;
    }

    .team-draft-info span {
      color: #666;
      font-size: 13px;
    }

    .assign-another {
      margin-top: 12px;
    }

    .visibility-warning {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #b25d00;
      background: #fff3e0;
      border-radius: 8px;
      padding: 10px 12px;
      margin: 0 0 12px;
    }

    .assigned-teams {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }

    .assigned-team {
      padding: 16px;
      border: 1px solid #ddd;
      border-radius: 8px;
    }

    .assigned-team h3 {
      margin: 0 0 8px;
    }
  `,
})
export class EventDetailComponent implements OnInit {
  readonly slug = input.required<string>();

  private readonly router = inject(Router);
  private readonly resourceService = inject(ResourceService);
  private readonly submissionService = inject(SubmissionService);
  private readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly isCoach = this.authService.isCoach;
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly event = signal<Resource | null>(null);
  protected readonly hasDraft = signal(false);
  protected readonly teamDrafts = signal<ReportSubmission[]>([]);
  protected readonly myTeamAssignments = signal<ReportSubmission[]>([]);
  protected readonly submittedReport = signal<ReportSubmission | null>(null);

  async ngOnInit(): Promise<void> {
    const found = this.resourceService.getGuideBySlug(this.slug());
    this.event.set(found ?? null);
    try {
      if (found) {
        if (this.isCoach()) {
          await this.resourceService.loadHiddenGuides();
        }
        this.hasDraft.set(await this.submissionService.hasDraft(this.slug()));

        if (this.isCoach()) {
          this.teamDrafts.set(await this.submissionService.getTeamDraftsForEvent(this.slug()));
        } else {
          const assignments = await this.submissionService
            .getMyTeamSubmissionsForEvent(this.slug());
          this.myTeamAssignments.set(assignments);
          if (assignments.length === 0) {
            this.submittedReport.set(await this.submissionService.getSubmittedReport(this.slug()));
          }
        }
      }
    } catch (error: unknown) {
      console.error('Failed to load practice event details.', error);
      this.loadError.set('Your report access could not be verified. Please try again later.');
    } finally {
      this.loading.set(false);
    }
  }

  protected startReport(): void {
    const e = this.event();
    if (e) {
      this.router.navigate(['/practice-events', e.slug, 'report']);
    }
  }

  protected startAssignment(assignment: ReportSubmission): void {
    const e = this.event();
    if (!e || !assignment.id) return;
    this.router.navigate(['/practice-events', e.slug, 'report'], {
      queryParams: { teamSubmissionId: assignment.id },
    });
  }

  protected teammateNames(assignment: ReportSubmission): string {
    const currentUid = this.authService.user()?.uid;
    const names = (assignment.teamMemberUids ?? []).flatMap((uid, index) =>
      uid !== currentUid && assignment.teamMemberNames?.[index]
        ? [assignment.teamMemberNames[index]]
        : [],
    );
    return names.length > 0 ? names.join(', ') : 'No teammates listed';
  }

  protected async startNewReport(): Promise<void> {
    const e = this.event();
    if (!e) return;
    // Get and reset the existing draft so it becomes blank
    const draft = await this.submissionService.getOrCreateDraft(e.slug);
    if (draft.id) {
      await this.submissionService.resetDraft(draft.id, e.slug);
    }
    this.router.navigate(['/practice-events', e.slug, 'report']);
  }

  // ── Coach actions ──────────────────────────────────────────────────

  protected assignTeam(): void {
    const e = this.event();
    if (!e || !this.validateAssignmentVisibility()) return;

    const dialogRef = this.dialog.open(AssignTeamDialogComponent, {
      width: '440px',
      data: { practiceEventId: e.slug, practiceEventTitle: e.title },
    });

    dialogRef.afterClosed().subscribe(async (result: AssignTeamDialogResult | undefined) => {
      if (!result) return;
      try {
        await this.resourceService.loadHiddenGuides();
        if (!this.validateAssignmentVisibility()) return;
        await this.submissionService.createTeamDraft(result.memberUids, e.slug, result.memberNames);
        this.snackBar.open(`Team assigned with ${result.memberUids.length} members.`, 'OK', { duration: 3000 });
        // Refresh
        this.teamDrafts.set(await this.submissionService.getTeamDraftsForEvent(this.slug()));
      } catch {
        this.snackBar.open('Failed to assign team. Please try again.', 'OK', { duration: 5000 });
      }
    });
  }

  protected manageLocks(submissionId: string): void {
    this.dialog.open(ManageLocksDialogComponent, {
      width: '440px',
      data: { submissionId },
    });
  }

  protected editTeam(draft: ReportSubmission): void {
    const e = this.event();
    if (!e || !draft.id || !this.validateAssignmentVisibility()) return;

    const dialogRef = this.dialog.open(AssignTeamDialogComponent, {
      width: '440px',
      data: {
        practiceEventId: e.slug,
        practiceEventTitle: e.title,
        memberUids: draft.teamMemberUids ?? [],
      },
    });

    dialogRef.afterClosed().subscribe(async (result: AssignTeamDialogResult | undefined) => {
      if (!result) return;
      try {
        await this.resourceService.loadHiddenGuides();
        if (!this.validateAssignmentVisibility()) return;
        await this.submissionService.updateTeamAssignment(draft.id!, result.memberUids, result.memberNames);
        this.teamDrafts.set(await this.submissionService.getTeamDraftsForEvent(this.slug()));
        this.snackBar.open('Team assignment updated.', 'OK', { duration: 3000 });
      } catch {
        this.snackBar.open('Failed to update the team assignment.', 'OK', { duration: 5000 });
      }
    });
  }

  protected cancelTeam(draft: ReportSubmission): void {
    if (!draft.id) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Cancel Team Assignment',
        message: `Cancel the assignment for ${this.teamMemberNames(draft)}? Any report work for this assignment will be permanently deleted.`,
        confirmText: 'Cancel Assignment',
        confirmColor: 'warn',
        icon: 'delete',
      },
    });
    dialogRef.afterClosed().subscribe(async (confirmed: boolean | undefined) => {
      if (!confirmed) return;
      try {
        await this.submissionService.deleteSubmission(draft.id!);
        this.teamDrafts.update((drafts) => drafts.filter((item) => item.id !== draft.id));
        this.snackBar.open('Team assignment canceled.', 'OK', { duration: 3000 });
      } catch {
        this.snackBar.open('Failed to cancel the team assignment.', 'OK', { duration: 5000 });
      }
    });
  }

  protected teamMemberNames(draft: ReportSubmission): string {
    return draft.teamMemberNames?.join(', ') || 'Unnamed team';
  }

  protected isEventVisible(): boolean {
    const e = this.event();
    return !!e && !this.resourceService.hiddenGuideIds().has(e.id);
  }

  private validateAssignmentVisibility(): boolean {
    if (this.isEventVisible()) return true;
    this.snackBar.open(
      'Make this practice event visible before assigning or changing a team.',
      'OK',
      { duration: 5000 },
    );
    return false;
  }
}
