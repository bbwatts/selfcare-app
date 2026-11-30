import { useState, useEffect, useRef } from "react";
import { View, TextInput, Button, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from "react-native";
import * as SQLite from "expo-sqlite";

type MoodNote = {
  text: string;
  createdAt: string;
  id: string;
  syncStatus: string;
  mood: number;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centeredText: {
    textAlign: "center",
    fontSize: 32,
    fontWeight: "bold",
    color: "#898989",
  },
  inputText: {
    borderWidth: 1,
    borderColor: "gray",
    borderRadius: 10,
    padding: 15,
    marginVertical: 20,
    width: "50%",
    color: "#898989",
  },
  statusmessage: {
    fontSize: 18,
    marginBottom: 10,
    color: "#898989",
  },
  button: {
    width: "30%",
    marginVertical: 10,
  },
  flatList: {
    width: "50%",
    marginTop: 20,
    flexGrow: 0,
  },
  flatListText: {
    color: "#898989",
  },
  moodButton: {
    fontSize: 24,
    marginHorizontal: 5,
    color: "#898989",
  },
  moodPicked: {
    fontSize: 24,
    marginHorizontal: 5,
    color: "blue",
    fontWeight: "bold",
  },
  averagemood: {
    color: "#898989",
  }
});

export default function MoodNotesScreen() {
  const dbRef = useRef<SQLite.SQLiteDatabase | null>(null);

  const [note, setNote] = useState<MoodNote>({text: '', createdAt: '', id: '', syncStatus: '', mood: 0});

  const [notes, setNotes] = useState<MoodNote[]>([]);

  const [status, setStatus] = useState('');

  const [mood, setMood] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');

  useEffect(() => {
  const loadNotes = async () => {
    try {
      const database = await SQLite.openDatabaseAsync('notes.db');
      dbRef.current = database;
      await database.execAsync(`CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY NOT NULL, text TEXT NOT NULL, createdAt TEXT NOT NULL, mood INTEGER NOT NULL, syncStatus TEXT NOT NULL);`);
      const savedNotes = await database.getAllAsync<MoodNote>('SELECT * FROM notes');
      setNotes(savedNotes);
    } catch {
      setStatus('Unable to load your notes.');
    }
  };
  loadNotes();
}, []);

  const saveNote = async () => {
    //uses trim to handle string better
    if (note.text.trim() === '') {
      setStatus('Please enter a note before saving.');
      return;
    }
    if (note.text.length > 200) {
      setStatus('Your note must be 200 characters or less.');
      return;
    }
    if (mood === 0) {
      Alert.alert('Please pick a mood from 1 to 5.');
      return;
    }

    try {
    if (editingId) {
      const updatedNotes = notes.map((n) => n.id === editingId ? { ...n, text: note.text.trim(), mood, syncStatus: 'pending' } : n);
      setNotes(updatedNotes);
      await dbRef.current?.runAsync('UPDATE notes SET text = ?, mood = ?, syncStatus = ? WHERE id = ?', note.text.trim(), mood, 'pending', editingId);
      setEditingId(null);
      setNote({ text: '', createdAt: '', id: '', syncStatus: '', mood: 0 });
      setMood(0);
      setStatus('Note updated on this device.');
      return;
    }

    const newNote = { text: note.text.trim(), createdAt: new Date().toLocaleString(), id: Date.now().toString(), syncStatus: 'pending', mood };
    const updatedNotes = [...notes, newNote];
    setNotes(updatedNotes);
    await dbRef.current?.runAsync('INSERT INTO notes (id, text, createdAt, mood, syncStatus) VALUES (?, ?, ?, ?, ?)', newNote.id, newNote.text, newNote.createdAt, newNote.mood, newNote.syncStatus);
    setNote({ text: '', createdAt: '', id: '', syncStatus: '', mood: 0 });
    setMood(0);
    setStatus('Note saved on this device.');
    } 
    catch {
      setStatus('Unable to save your note. Please try again.');
    }
  };

  const syncNow = async () => {
  if (!dbRef.current) {
    setStatus('Database is still loading. Try again in a second.');
    return;
  }
  try {
    const result = await dbRef.current.runAsync('UPDATE notes SET syncStatus = ? WHERE syncStatus = ?', 'synced', 'pending');
    if (result.changes === 0) {
      setStatus('All notes are already synced.');
      return;
    }
    const savedNotes = await dbRef.current.getAllAsync<MoodNote>('SELECT * FROM notes');
    setNotes(savedNotes);
    setStatus(`Synced ${result.changes} note(s).`);
  } catch {
    setStatus('Unable to sync your notes. Please try again.');
  }
};

  const filteredNotes = notes.filter((n) =>
    n.text.toLowerCase().includes(search.toLowerCase())
  );

  const notesById = new Map(notes.map((n) => [n.id, n]));

  const avgMood = notes.length ? (notes.reduce((sum, n) => sum + n.mood, 0) / notes.length).toFixed(1) : '0';

  return (
    <View style={styles.container}>
        <Text style={styles.centeredText}>Mood Notes</Text>
      <Text style={styles.statusmessage}>Status: {status}</Text>
      <Text>How are you feeling?</Text>
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((num) => (
          <TouchableOpacity key={num} onPress={() => setMood(num)}>
            <Text style={mood === num ? styles.moodPicked : styles.moodButton}>
              {num}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput
        multiline={true}
        maxLength={200}
        value={note.text}
        onChangeText={(text) => setNote({...note, text})}
        placeholder="Enter a note about your mood."
        placeholderTextColor="#898989"
        style={styles.inputText}
      />
      <Text style={styles.statusmessage}>{note.text.length} / 200 characters</Text>
      <View style={styles.button}>
        <Button title="Save Note" onPress={saveNote} />
      </View>
      <View style={styles.button}>
        <Button title="Sync Now" onPress={syncNow} />
      </View>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search notes..."
        placeholderTextColor="#898989"
        style={styles.inputText}
      />
      <Text style={styles.averagemood}>Average mood: {avgMood} across {notes.length} note(s)</Text>
      <Text style={styles.centeredText}>Saved Notes:</Text>
      <FlatList 
        style={styles.flatList}
        data={filteredNotes}
        renderItem={({ item }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 4 }}>
            <TouchableOpacity
              //delete button to delete the note
              style={{ borderWidth: 1, borderColor: 'gray', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginRight: 8 }}
              onPress={async () => {
                const updatedNotes = notes.filter((n) => n.id !== item.id);
                setNotes(updatedNotes);
                await dbRef.current?.runAsync('DELETE FROM notes WHERE id = ?', item.id);
                setStatus('Note deleted from this device.');
              }}>
              <Text style={{ fontSize: 12, color: 'red' }}>Delete</Text>
            </TouchableOpacity>
            <TouchableOpacity
              //edit button to edit the note and save over the old note
              style={{ borderWidth: 1, borderColor: 'gray', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginRight: 8 }}
              onPress={() => {
                const noteToEdit = notesById.get(item.id);
                if (noteToEdit) {
                  setNote(noteToEdit);
                  setMood(noteToEdit.mood);
                  setEditingId(item.id);
                }
              }}>
              <Text style={{ fontSize: 12, color: 'blue' }}>Edit</Text>
            </TouchableOpacity>
            <Text style={[styles.flatListText, { flex: 1 }]}>{item.createdAt} - {item.text} mood: {item.mood} ({item.syncStatus})</Text>
          </View>
        )}
        keyExtractor={(item) => item.id}
      />
    </View>
  );
}