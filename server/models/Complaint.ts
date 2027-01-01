import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Complaint extends Model {
  declare id: number;
  declare user_id: number;
  declare description: string;
  declare location: string;
  declare region: string;
  declare category: string;
  declare image_url: string;
  declare status: 'Pending' | 'Assigned' | 'In Progress' | 'Resolved' | 'Completed' | 'Closed';
  declare priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'UNASSESSED';
  declare is_sos: boolean;
  declare is_safety_hazard: boolean | null;
  declare ai_urgency_score: number | null;
  declare ai_suggested_action: string | null;
  declare created_at: Date;
  declare completed_at: Date | null;
}

Complaint.init({
  id:           { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  user_id:      { type: DataTypes.INTEGER, allowNull: false },
  description:  { type: DataTypes.TEXT, allowNull: false },
  location:     { type: DataTypes.STRING, allowNull: false },
  region:       { type: DataTypes.STRING, allowNull: false, defaultValue: 'General' },
  category:     { type: DataTypes.STRING, allowNull: false, defaultValue: 'Other' },
  image_url:    { type: DataTypes.STRING, allowNull: true },
  status: {
    type: DataTypes.ENUM('Pending','Assigned','In Progress','Resolved','Completed','Closed'),
    allowNull: false,
    defaultValue: 'Pending',
  },
  priority: {
    type: DataTypes.ENUM('LOW','MEDIUM','HIGH','CRITICAL','UNASSESSED'),
    allowNull: false,
    defaultValue: 'UNASSESSED',
  },
  is_sos:              { type: DataTypes.BOOLEAN, defaultValue: false },
  is_safety_hazard:    { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: null },
  ai_urgency_score:    { type: DataTypes.INTEGER, allowNull: true },
  ai_suggested_action: { type: DataTypes.TEXT, allowNull: true },
  completed_at:        { type: DataTypes.DATE, allowNull: true },
}, {
  sequelize,
  modelName: 'Complaint',
  createdAt: 'created_at',
  updatedAt: false,
});
